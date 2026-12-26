//! Zeller (WhatsApp Seller): el panel propio de WhatsApp por la vía oficial de Meta. No se maneja su pantalla: desde su
//! página, con la sesión que abrió la persona, se le pide a su API (canales/zeller/api.js). Leer ahí no marca nada como leído.

use serde_json::{Value, json};

use crate::browser::Browser;

const HOME: &str = "https://whatsapp-seller.afzea2003.workers.dev/";
const INBOX: &str = "https://whatsapp-seller.afzea2003.workers.dev/conversations";

/// Lo que se le puede pedir, y lo que contesta la página. `state` la abre, si no está abierta.
pub async fn ask(browser: &Browser, does: &str, said: &Value) -> Result<Value, String> {
    if !["state", "chats", "read", "past", "listen", "send"].contains(&does) {
        return Err("Eso no se le pide a Zeller.".into());
    }
    let there = browser.said()["tabs"].as_array().and_then(|tabs| tabs.iter().find(|tab| tab["active"] == true)).and_then(|tab| tab["url"].as_str()).is_some_and(|url| url.starts_with(HOME));
    if !there {
        browser.goto(INBOX).await?;
        if does == "state" {
            return Ok(json!({ "state": "loading" }));
        }
        return Err("Ese chat no está a la vista en Zeller todavía.".into());
    }
    let mut asked = json!({ "does": does });
    for name in ["chat", "most", "text", "to", "id", "from", "file", "dry"] {
        if !said[name].is_null() {
            asked[name] = said[name].clone();
        }
    }
    let source = format!("({})({}, {})", include_str!("canales/zeller/api.js").trim(), asked, include_str!("canales/whatsapp/nota.js").trim());
    match browser.evaluated(&source).await {
        Ok(got) => match got["wrong"].as_str() {
            Some(wrong) => Err(wrong.to_owned()),
            None => Ok(got),
        },
        // Recargando, la página no contesta: aún no está.
        Err(_) if does == "state" => Ok(json!({ "state": "loading" })),
        Err(wrong) => Err(wrong),
    }
}
