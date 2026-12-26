//! WhatsApp Web en uno de estos navegadores: lo que el plugin WhatsApp le pide al programa (es este mismo, arrancado
//! aparte para él). Leer y escribir es mirar y manejar su página como lo haría su persona: se lee lo que la página
//! enseña (canales/whatsapp/*.js) y se pulsa y se teclea de verdad, que a lo que no es de verdad no le hace caso.
//!
//! Va por lo que su página lleva puesto para sus propias pruebas (`data-testid`), que es lo que menos le cambia. Si
//! cambia, esto deja de hallar las cosas y lo dice; no hace nada a ciegas.
//!
//! Abrir un chat lo da por leído ante quien escribió: es lo que hace WhatsApp Web al abrirlo, y no hay otra forma de
//! leerlo por aquí.

use std::time::Duration;

use serde_json::{Value, json};

use crate::browser::Browser;

const HOME: &str = "https://web.whatsapp.com/";
const CHAT: &str = include_str!("canales/whatsapp/chat.js");
const ROW: &str = include_str!("canales/whatsapp/fila.js");
const STICKERS: &str = include_str!("canales/whatsapp/pegatinas.js");
const PORTRAIT: &str = include_str!("canales/whatsapp/retrato.js");
const LIST: &str = include_str!("canales/whatsapp/bajar.js");

fn called(source: &str, with: &Value) -> String {
    format!("({source})({with})")
}

/// Lo que dice un texto, sin lo que la caja de WhatsApp pinta a su manera mientras se escribe: los emojis (que pone
/// como imágenes), las marcas de formato (los asteriscos de la negrita, los guiones de una lista, que vuelve
/// viñetas), los espacios y los saltos de línea. Quedan sus letras y sus cifras, que es por lo que se compara.
fn bare(text: &str) -> String {
    text.chars().filter(|letter| letter.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

/// Pone un texto, entero y de una vez, en una caja de escribir de WhatsApp Web, como quien lo pega (escribir.js):
/// tecleado, la caja lo arregla a su manera mientras se escribe (vuelve lista lo que empieza por un guion, y a la línea
/// siguiente le pone otro), y lo que queda no es lo que se quería.
async fn write(browser: &Browser, field: &str, text: &str) -> Result<(), String> {
    let put = browser.evaluated(&format!("({})({}, {})", include_str!("canales/whatsapp/escribir.js"), json!(field), json!(text))).await?;
    match put["wrong"].as_str() {
        Some(wrong) => Err(wrong.to_owned()),
        None => Ok(()),
    }
}

/// Cómo está su cuenta: `loading`, `qr` (sin vincular, enseña su código) o `ready`. Lo abre, si no lo está.
pub async fn state(browser: &Browser) -> Result<Value, String> {
    let there = browser.said()["tabs"].as_array().and_then(|tabs| tabs.iter().find(|tab| tab["active"] == true)).and_then(|tab| tab["url"].as_str()).is_some_and(|url| url.starts_with(HOME));
    if !there {
        browser.goto(HOME).await?;
        return Ok(json!("loading"));
    }
    Ok(browser.evaluated(include_str!("canales/whatsapp/estado.js")).await.unwrap_or_else(|_| json!("loading")))
}

/// Los chats que se ven en su lista, con cuántos mensajes tiene cada uno sin leer.
pub async fn chats(browser: &Browser) -> Result<Value, String> {
    browser.evaluated(include_str!("canales/whatsapp/lista.js")).await
}

/// Un nombre, sin lo que no se ve: el mismo emoji se escribe de varias maneras, con o sin su marca de color.
fn told(name: &str) -> String {
    name.chars().filter(|one| !one.is_whitespace() && !matches!(one, '\u{fe0e}' | '\u{fe0f}' | '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{2069}')).collect()
}

/// Y sin ningún emoji: solo sus letras y sus números.
fn letters(name: &str) -> String {
    name.chars().filter(|one| one.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

/// Abre el chat que se llama así, si no es ya el que está abierto.
async fn open(browser: &Browser, name: &str) -> Result<(), String> {
    let is = |chat: &Value| chat["name"].as_str().is_some_and(|one| told(one) == told(name));
    let was = browser.evaluated(&called(CHAT, &json!(1))).await?;
    if is(&was) {
        return Ok(());
    }
    // Si la cabecera no dice los emojis del nombre, vale el resto: se acaba de pulsar su fila. Menos si el que estaba abierto se llama
    // casi igual, que entonces no se sabría si ya cambió.
    let near = |chat: &Value| chat["name"].as_str().is_some_and(|one| !letters(one).is_empty() && letters(one) == letters(name));
    let alike = near(&was);
    // La primera vez lo trae a la vista, y la segunda dice dónde quedó. Si no está entre los que se ven, se baja por la lista.
    let mut there = !browser.evaluated(&called(ROW, &json!(name))).await?.is_null();
    if !there && browser.evaluated(&called(LIST, &json!("top"))).await? == true {
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
    for _ in 0..80 {
        there = there || !browser.evaluated(&called(ROW, &json!(name))).await?.is_null();
        if there || browser.evaluated(&called(LIST, &json!("down"))).await? != true {
            break;
        }
        tokio::time::sleep(Duration::from_millis(110)).await;
    }
    tokio::time::sleep(Duration::from_millis(250)).await;
    let at = browser.evaluated(&called(ROW, &json!(name))).await?;
    let (Some(x), Some(y)) = (at["x"].as_f64(), at["y"].as_f64()) else {
        browser.evaluated(&called(LIST, &json!("top"))).await?;
        return Err("Ese chat no está a la vista en la lista de WhatsApp.".into());
    };
    browser.tap(x, y);
    for _ in 0..25 {
        tokio::time::sleep(Duration::from_millis(200)).await;
        let now = browser.evaluated(&called(CHAT, &json!(1))).await?;
        if is(&now) || (!alike && near(&now)) {
            // La lista vuelve arriba, que es donde sale lo nuevo.
            browser.evaluated(&called(LIST, &json!("top"))).await?;
            // Sus mensajes llegan un momento después que su nombre.
            tokio::time::sleep(Duration::from_millis(500)).await;
            return Ok(());
        }
    }
    Err("No se pudo abrir ese chat en WhatsApp.".into())
}

/// La foto que hay en ese recuadro de la página, como imagen que cabe en cualquier sitio. Nada, si no hay recuadro.
pub async fn pictured(browser: &Browser, face: &Value) -> Option<String> {
    clear(browser, face, 2.0).await
}
/// Lo mismo, a tantas veces su tamaño: la página suele tener la foto más grande de como la enseña.
async fn clear(browser: &Browser, face: &Value, scale: f64) -> Option<String> {
    let (x, y, width, height) = (face["x"].as_f64()?, face["y"].as_f64()?, face["width"].as_f64()?, face["height"].as_f64()?);
    browser.clip(x, y, width, height, scale).await.ok().map(|image| format!("data:image/jpeg;base64,{image}"))
}

/// La foto de un chat, sacada de su fila en la lista: no lo abre, así que no lo da por leído. `there`, si la fila está a la vista.
pub async fn face(browser: &Browser, name: &str) -> Result<Value, String> {
    if browser.evaluated(&called(ROW, &json!(name))).await?.is_null() {
        return Ok(json!({ "there": false }));
    }
    // Pedirla la trae a la vista: se mira otra vez cuando dejó de moverse.
    tokio::time::sleep(Duration::from_millis(200)).await;
    let row = browser.evaluated(&called(ROW, &json!(name))).await?;
    let photo = pictured(browser, &row["face"]).await;
    browser.evaluated(&called(LIST, &json!("top"))).await?;
    Ok(json!({ "there": !row.is_null(), "photo": photo }))
}

/// La foto en grande de alguien, de la ficha de su chat, que se abre para eso: solo se pide de uno que ya esté leído.
pub async fn portrait(browser: &Browser, name: &str, hurry: impl Fn() -> bool) -> Result<Value, String> {
    open(browser, name).await?;
    if hurry() {
        return Ok(json!({ "later": true }));
    }
    let mut seen = browser.evaluated(&called(PORTRAIT, &Value::Null)).await?;
    let (Some(x), Some(y)) = (seen["open"]["x"].as_f64(), seen["open"]["y"].as_f64()) else {
        return Ok(json!({ "there": false }));
    };
    browser.tap(x, y);
    // Primero sale la pequeña, y la grande la cambia al llegar.
    let mut came = 0;
    for _ in 0..16 {
        tokio::time::sleep(Duration::from_millis(150)).await;
        seen = browser.evaluated(&called(PORTRAIT, &Value::Null)).await?;
        // Hay algo que mandar: se cierra ya, y la foto queda para otro rato.
        if hurry() && seen["photo"].is_object() {
            break;
        }
        came += i32::from(seen["photo"].is_object());
        if came > 1 && (seen["photo"]["whole"].as_f64().unwrap_or(0.0) >= 200.0 || came > 7) {
            break;
        }
    }
    let later = hurry();
    let photo = match seen["photo"]["width"].as_f64() {
        Some(width) if !later => clear(browser, &seen["photo"], (320.0 / width).clamp(1.0, 3.0)).await,
        _ => None,
    };
    // Se deja como estaba, para que lo siguiente encuentre el chat en su sitio.
    match (seen["close"]["x"].as_f64(), seen["close"]["y"].as_f64()) {
        (Some(x), Some(y)) => browser.tap(x, y),
        _ if seen["photo"].is_object() => browser.press("Escape")?,
        _ => {}
    }
    tokio::time::sleep(Duration::from_millis(250)).await;
    Ok(json!({ "there": true, "photo": photo, "later": later }))
}

/// Un chat, abierto para eso: si es un grupo, y sus últimos mensajes.
pub async fn read(browser: &Browser, name: &str, most: u64) -> Result<Value, String> {
    open(browser, name).await?;
    // Sus mensajes se pintan poco a poco al abrirlo: se espera a que dejen de llegar.
    let mut chat = Value::Null;
    let mut before = usize::MAX;
    let mut steady = 0;
    for _ in 0..16 {
        chat = browser.evaluated(&called(CHAT, &json!(most.clamp(1, 60)))).await?;
        let now = chat["messages"].as_array().map_or(0, Vec::len);
        // Quieto unas cuantas veces seguidas: el primero llega solo, y los demás un momento después.
        steady = if now > 0 && now == before { steady + 1 } else { 0 };
        if steady >= 3 || now as u64 >= most.clamp(1, 60) {
            break;
        }
        before = now;
        tokio::time::sleep(Duration::from_millis(300)).await;
    }
    // Su foto, si tiene una: sacada de lo que se ve (en su fila de la lista, o en la cabecera del chat), como imagen
    // que cabe en cualquier sitio.
    let row = browser.evaluated(&called(ROW, &json!(name))).await.unwrap_or_default();
    let face = if row["face"].is_object() { &row["face"] } else { &chat["face"] };
    let photo = pictured(browser, face).await;
    if let Some(chat) = chat.as_object_mut() {
        chat.remove("box");
        chat.remove("face");
        // Los stickers se enseñan: son lo que se dijo.
        if chat["messages"].as_array().is_some_and(|all| all.iter().any(|one| one["kind"] == "sticker")) {
            chat.insert("stickers".into(), browser.evaluated(&called(STICKERS, &json!(6))).await.unwrap_or_default());
        }
        if let Some(photo) = photo {
            chat.insert("photo".into(), json!(photo));
        }
    }
    Ok(chat)
}

/// Escribe algo en un chat y lo manda. `dry`: lo escribe, mira que quedó escrito y lo borra sin mandarlo.
/// Con `to`, citando ese mensaje.
pub async fn send(browser: &Browser, name: &str, text: &str, to: Option<&str>, dry: bool) -> Result<Value, String> {
    let text = text.trim();
    if text.is_empty() || text.chars().count() > 4000 {
        return Err("Eso no se puede mandar: o no dice nada, o es demasiado largo.".into());
    }
    open(browser, name).await?;
    let chat = browser.evaluated(&called(CHAT, &json!(3))).await?;
    let (Some(x), Some(y)) = (chat["box"]["x"].as_f64(), chat["box"]["y"].as_f64()) else { return Err("En ese chat no se puede escribir.".into()) };
    // Lo que su persona dejó a medio escribir ahí es suyo: no se le escribe encima ni se le manda.
    if !chat["box"]["text"].as_str().unwrap_or_default().trim().is_empty() {
        return Err("En ese chat hay algo a medio escribir, y no se toca: mándalo o bórralo tú.".into());
    }
    if let Some(to) = to {
        cite(browser, to).await?;
    }
    browser.tap(x, y);
    tokio::time::sleep(Duration::from_millis(250)).await;
    let key = |key: &str, code: &str, vk: u32, mods: u32, down: bool| json!({ "t": "key", "down": down, "key": key, "code": code, "vk": vk, "mods": mods });
    write(browser, r#"#main [data-testid="conversation-compose-box-input"]"#, text).await?;
    let mut written = Value::Null;
    for _ in 0..12 {
        tokio::time::sleep(Duration::from_millis(80)).await;
        written = browser.evaluated(&called(CHAT, &json!(1))).await?;
        if bare(written["box"]["text"].as_str().unwrap_or_default()) == bare(text) {
            break;
        }
    }
    let clear = || browser.input(&[key("a", "KeyA", 65, 2, true), key("a", "KeyA", 65, 2, false), key("Backspace", "Backspace", 8, 0, true), key("Backspace", "Backspace", 8, 0, false)]);
    if bare(written["box"]["text"].as_str().unwrap_or_default()) != bare(text) {
        clear();
        return Err("No quedó escrito como debía, y no se mandó.".into());
    }
    if dry {
        clear();
        tokio::time::sleep(Duration::from_millis(300)).await;
        let after = browser.evaluated(&called(CHAT, &json!(1))).await?;
        return Ok(json!({ "typed": true, "text": written["box"]["text"], "cleared": after["box"]["text"].as_str().unwrap_or_default().trim().is_empty() }));
    }
    // Salió si la caja quedó vacía y lo último del chat es un mensaje propio que antes no estaba. No se compara lo que
    // dice: WhatsApp lo pinta a su manera (la negrita sin sus asteriscos, los emojis como imágenes), y no coincidiría.
    let before = written["messages"].as_array().and_then(|all| all.last()).map(|one| one["id"].clone());
    browser.press("Enter")?;
    for _ in 0..60 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        let now = browser.evaluated(&called(CHAT, &json!(1))).await?;
        let last = now["messages"].as_array().and_then(|all| all.last());
        if let Some(last) = last.filter(|last| last["out"] == true && Some(&last["id"]) != before.as_ref())
            && now["box"]["text"].as_str().unwrap_or_default().trim().is_empty()
        {
            return Ok(json!({ "sent": last["id"] }));
        }
    }
    Err("No se pudo comprobar que el mensaje saliera: míralo en WhatsApp.".into())
}

/// Manda una foto de la web a un chat, por su dirección, con un pie si se da. La trae el propio navegador, en otra
/// pestaña (pasa por la guarda como cualquier sitio).
pub async fn show(browser: &Browser, name: &str, address: &str, caption: &str, dry: bool) -> Result<Value, String> {
    if !address.starts_with("https://") {
        return Err("Una foto se manda por su dirección en la web, con https.".into());
    }
    let image = browser.fetched(address).await?;
    shown(browser, name, &image, caption, dry).await
}

/// Manda una foto (JPEG, en base64) a un chat, con un pie si se da.
pub async fn shown(browser: &Browser, name: &str, image: &str, caption: &str, dry: bool) -> Result<Value, String> {
    attached(browser, name, &json!({ "name": "foto.jpg", "type": "image/jpeg", "data": image }), caption, dry).await
}

/// Lo que hay de un mensaje del chat abierto (mensaje.js), para pulsarlo.
async fn part(browser: &Browser, id: &str, step: &str, emoji: &str) -> Result<Option<(f64, f64)>, String> {
    let at = browser.evaluated(&format!("({})({}, {}, {})", include_str!("canales/whatsapp/mensaje.js"), json!(id), json!(step), json!(emoji))).await?;
    Ok(at["x"].as_f64().zip(at["y"].as_f64()))
}
/// Lo mismo, esperando un momento a que salga.
async fn awaited(browser: &Browser, id: &str, step: &str, emoji: &str) -> Result<Option<(f64, f64)>, String> {
    for _ in 0..10 {
        if let Some(at) = part(browser, id, step, emoji).await? {
            return Ok(Some(at));
        }
        tokio::time::sleep(Duration::from_millis(120)).await;
    }
    Ok(None)
}
/// Pasa el ratón por encima de un mensaje: sus botones solo salen así.
async fn over(browser: &Browser, id: &str) -> Result<(), String> {
    if part(browser, id, "place", "").await?.is_none() {
        return Err("Ese mensaje no está a la vista en WhatsApp.".into());
    }
    tokio::time::sleep(Duration::from_millis(200)).await;
    let Some((x, y)) = part(browser, id, "place", "").await? else { return Err("Ese mensaje no está a la vista en WhatsApp.".into()) };
    browser.input(&[json!({ "t": "move", "x": x - 6.0, "y": y, "buttons": 0 }), json!({ "t": "move", "x": x, "y": y, "buttons": 0 })]);
    Ok(())
}

/// Deja puesta la cita de un mensaje en la caja, por su menú. Si no se pudo, lo deja todo como estaba.
async fn cite(browser: &Browser, id: &str) -> Result<(), String> {
    const NO: &str = "No se pudo citar ese mensaje en WhatsApp.";
    over(browser, id).await.map_err(|_| NO.to_owned())?;
    let Some((x, y)) = awaited(browser, id, "menu", "").await? else { return Err(NO.into()) };
    browser.tap(x, y);
    if let Some((x, y)) = awaited(browser, id, "reply", "").await? {
        browser.tap(x, y);
        if awaited(browser, id, "cited", "").await?.is_some() {
            return Ok(());
        }
    }
    let _ = browser.press("Escape");
    tokio::time::sleep(Duration::from_millis(200)).await;
    Err(NO.into())
}

/// Reacciona a un mensaje con uno de los emojis de la barra de WhatsApp.
pub async fn react(browser: &Browser, name: &str, id: &str, emoji: &str) -> Result<Value, String> {
    const NO: &str = "No se pudo reaccionar a ese mensaje en WhatsApp.";
    open(browser, name).await?;
    over(browser, id).await?;
    let Some((x, y)) = awaited(browser, id, "react", "").await? else { return Err(NO.into()) };
    browser.tap(x, y);
    let Some((x, y)) = awaited(browser, id, "emoji", emoji).await? else {
        let _ = browser.press("Escape");
        return Err(NO.into());
    };
    browser.tap(x, y);
    tokio::time::sleep(Duration::from_millis(500)).await;
    Ok(json!({ "reacted": true }))
}

/// El sonido de una nota de voz: se le da a sonar en WhatsApp Web, callado, y se toma lo que suena. Para quien la mandó queda oída, así
/// que solo se pide cuando la persona la quiere oír. Llega a trozos: el primero dice cuánto es, y los demás se piden desde `from`.
pub async fn listen(browser: &Browser, name: &str, id: &str, from: u64) -> Result<Value, String> {
    const NO: &str = "No se pudo traer esa nota de voz de WhatsApp.";
    let sound = async |step: &str| browser.evaluated(&format!("({})({}, {}, {from})", include_str!("canales/whatsapp/sonido.js"), json!(step), json!(id))).await;
    if from > 0 {
        let piece = sound("piece").await?;
        return if piece.is_null() { Err(NO.into()) } else { Ok(piece) };
    }
    open(browser, name).await?;
    // Una de hace días puede estar más arriba de lo que se ve al abrir.
    for nth in 0..12 {
        if part(browser, id, "place", "").await?.is_some() {
            break;
        }
        if nth == 11 {
            return Err("Esa nota de voz ya no está entre lo último de ese chat: óyela en WhatsApp.".into());
        }
        browser.evaluated(include_str!("canales/whatsapp/subir.js")).await?;
        tokio::time::sleep(Duration::from_millis(400)).await;
    }
    tokio::time::sleep(Duration::from_millis(250)).await;
    sound("arm").await?;
    let mut got = Err(NO.to_owned());
    // La primera vez puede que solo la baje, y haya que volver a darle.
    'tries: for _ in 0..3 {
        let at = sound("button").await?;
        let (Some(x), Some(y)) = (at["x"].as_f64(), at["y"].as_f64()) else { break };
        browser.tap(x, y);
        for _ in 0..16 {
            tokio::time::sleep(Duration::from_millis(200)).await;
            let now = sound("take").await?;
            if let Some(wrong) = now["wrong"].as_str() {
                got = Err(wrong.to_owned());
                break 'tries;
            }
            if now["data"].is_string() {
                got = Ok(now);
                break 'tries;
            }
        }
    }
    sound("done").await?;
    got
}

/// Sube por un chat hasta traer `most` mensajes más de los que enseña al abrirlo, o hasta que no haya más.
pub async fn past(browser: &Browser, name: &str, most: u64) -> Result<Value, String> {
    open(browser, name).await?;
    const UP: &str = include_str!("canales/whatsapp/subir.js");
    let first = browser.evaluated(UP).await?.as_u64().unwrap_or(0);
    let wanted = (first + most.clamp(1, 100)).min(300);
    let (mut now, mut still) = (first, 0);
    // Lo de antes llega a tandas: se da por acabado cuando deja de crecer un rato.
    for _ in 0..40 {
        if now >= wanted || still >= 7 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(400)).await;
        let next = browser.evaluated(UP).await?.as_u64().unwrap_or(now);
        still = if next > now { 0 } else { still + 1 };
        now = next.max(now);
    }
    let mut chat = browser.evaluated(&called(CHAT, &json!(300))).await?;
    if let Some(chat) = chat.as_object_mut() {
        chat.remove("box");
        chat.remove("face");
        chat.insert("more".into(), json!(now >= wanted));
    }
    Ok(chat)
}

/// Manda un archivo (`{name, type, data}`, en base64) a un chat, con un pie si se da: se le pega a WhatsApp Web en la caja
/// de escribir, que enseña cómo va a quedar antes de mandarlo. `dry`: llega hasta ahí y lo descarta, sin mandarlo.
pub async fn attached(browser: &Browser, name: &str, file: &Value, caption: &str, dry: bool) -> Result<Value, String> {
    open(browser, name).await?;
    let chat = browser.evaluated(&called(CHAT, &json!(1))).await?;
    if chat["box"].is_null() {
        return Err("En ese chat no se puede escribir.".into());
    }
    // Lo que su persona dejó a medio escribir ahí es suyo: no se le pega nada encima.
    if !chat["box"]["text"].as_str().unwrap_or_default().trim().is_empty() {
        return Err("En ese chat hay algo a medio escribir, y no se toca: mándalo o bórralo tú.".into());
    }
    let before = chat["messages"].as_array().and_then(|all| all.last()).map(|one| one["id"].clone());
    let pasted = browser.evaluated(&format!("({})({}, {}, {}, {})", include_str!("canales/whatsapp/pegar.js").trim(), file["data"], json!(file["name"].as_str().unwrap_or("archivo")), json!(file["type"].as_str().unwrap_or("application/octet-stream")), include_str!("canales/whatsapp/nota.js").trim())).await?;
    if let Some(wrong) = pasted["wrong"].as_str() {
        return Err(wrong.to_owned());
    }
    const VIEW: &str = include_str!("canales/whatsapp/vista.js");
    let mut view = Value::Null;
    // La primera vez, WhatsApp Web aún tiene que bajarse esa vista.
    for _ in 0..150 {
        tokio::time::sleep(Duration::from_millis(80)).await;
        view = browser.evaluated(VIEW).await?;
        if view["caption"].is_object() || view["send"].is_object() || view["said"].is_string() {
            break;
        }
    }
    // La descarta, si quedó a medias: con Escape, y diciendo que sí donde pregunte.
    let discard = async || {
        let _ = browser.press("Escape");
        for _ in 0..12 {
            tokio::time::sleep(Duration::from_millis(250)).await;
            let Ok(now) = browser.evaluated(VIEW).await else { continue };
            if now["open"] != true {
                return true;
            }
            if let (Some(x), Some(y)) = (now["discard"]["x"].as_f64(), now["discard"]["y"].as_f64()) {
                browser.tap(x, y);
            }
        }
        false
    };
    let place = |of: &Value| of["x"].as_f64().zip(of["y"].as_f64());
    let (titled, sends) = (place(&view["caption"]), place(&view["send"]));
    if titled.is_none() && sends.is_none() {
        discard().await;
        return Err(match view["said"].as_str() {
            Some(said) => format!("WhatsApp no enseñó el archivo para mandarlo. Dice: «{said}»"),
            None => "WhatsApp no enseñó el archivo para mandarlo.".into(),
        });
    }
    if dry {
        return Ok(json!({ "shown": true, "discarded": discard().await }));
    }
    // Un video o un audio tarda en estar listo, y hasta entonces mandarlo no hace nada.
    for _ in 0..200 {
        if view["ready"] == true {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
        view = browser.evaluated(VIEW).await?;
    }
    if view["ready"] != true {
        discard().await;
        return Err("WhatsApp no enseñó el archivo para mandarlo: se quedó preparándolo.".into());
    }
    let (titled, sends) = (place(&view["caption"]), place(&view["send"]));
    // El pie, y mandarla: Intro en la caja del pie la manda.
    if let Some((x, y)) = titled {
        browser.tap(x, y);
    }
    // Recién puesta, la vista aún se está moviendo.
    tokio::time::sleep(Duration::from_millis(180)).await;
    if titled.is_some() && !caption.trim().is_empty() {
        tokio::time::sleep(Duration::from_millis(100)).await;
        write(browser, r#"[data-testid="media-caption-input-container"]"#, caption.trim()).await?;
        tokio::time::sleep(Duration::from_millis(300)).await;
    }
    // Lo que no lleva pie, como un audio, se manda con su botón.
    match (titled, sends) {
        (None, Some((x, y))) => browser.tap(x, y),
        _ => browser.press("Enter")?,
    }
    // Salió si la vista se cerró y lo último del chat es un mensaje propio que antes no estaba.
    for _ in 0..100 {
        tokio::time::sleep(Duration::from_millis(120)).await;
        let now = browser.evaluated(&called(CHAT, &json!(1))).await?;
        let gone = browser.evaluated(VIEW).await.is_ok_and(|view| view["open"] != true);
        let last = now["messages"].as_array().and_then(|all| all.last());
        if let Some(last) = last.filter(|last| gone && last["out"] == true && Some(&last["id"]) != before.as_ref()) {
            return Ok(json!({ "sent": last["id"] }));
        }
    }
    discard().await;
    Err("No se pudo comprobar que el archivo saliera: míralo en WhatsApp.".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn un_nombre_con_emojis_es_el_mismo() {
        assert_eq!(super::told("Lola \u{2764}\u{fe0f}"), super::told("Lola \u{2764}"));
        assert_ne!(super::told("Lola \u{2764}\u{fe0f}"), super::told("Lola"));
        assert_eq!(super::letters("Lola \u{2764}\u{fe0f}"), super::letters("Lola"));
        assert_ne!(super::letters("Lola 2"), super::letters("Lola"));
    }
}
