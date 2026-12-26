//! Lo que se envía a un cliente, guardado en la máquina que lo envía: una foto o una nota de voz hecha en el teléfono tiene que llegar
//! hasta aquí, y verse también en los demás equipos. Cada archivo se pide por una clave que no dice nada de él.

use serde_json::{Value, json};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

/// Lo más que pesa uno, ya en base64, y lo más que se guarda entre todos.
const ONE: u64 = 16 * 1024 * 1024;
const ALL: u64 = 600 * 1024 * 1024;
const LONG: Duration = Duration::from_secs(120 * 24 * 3600);
const PIECE: usize = 600_000;

fn place(folder: &Path, key: &str) -> Result<PathBuf, String> {
    if key.len() != 40 || !key.bytes().all(|one| one.is_ascii_hexdigit()) {
        return Err("Ese archivo no tiene una clave que valga.".into());
    }
    Ok(folder.join("archivos").join(key))
}

/// Un trozo que llega. El primero dice qué es; con el último queda guardado, y hasta entonces no se da.
pub fn put(folder: &Path, said: &Value) -> Result<Value, String> {
    use std::io::Write;
    const NO: &str = "No se pudo guardar ese archivo en el equipo.";
    let file = place(folder, said["key"].as_str().unwrap_or_default())?;
    let coming = file.with_extension("llega");
    let data = said["data"].as_str().unwrap_or_default();
    if !data.bytes().all(|one| one.is_ascii_alphanumeric() || matches!(one, b'+' | b'/' | b'=')) {
        return Err(NO.into());
    }
    if said["first"] == true {
        let home = folder.join("archivos");
        std::fs::create_dir_all(&home).map_err(|_| NO.to_owned())?;
        sweep(&home);
        let kind: String = said["type"].as_str().unwrap_or_default().chars().filter(|one| !one.is_control()).take(120).collect();
        std::fs::write(&coming, format!("{kind}\n")).map_err(|_| NO.to_owned())?;
    }
    let mut out = std::fs::OpenOptions::new().append(true).open(&coming).map_err(|_| NO.to_owned())?;
    if out.metadata().map_or(0, |its| its.len()) + data.len() as u64 > ONE {
        let _ = std::fs::remove_file(&coming);
        return Err("Ese archivo pesa demasiado para guardarlo.".into());
    }
    out.write_all(data.as_bytes()).map_err(|_| NO.to_owned())?;
    drop(out);
    if said["last"] == true {
        std::fs::rename(&coming, &file).map_err(|_| NO.to_owned())?;
    }
    Ok(json!({ "put": true }))
}

/// Qué es y sus letras, si está.
pub fn whole(folder: &Path, key: &str) -> Result<Option<(String, String)>, String> {
    let Ok(text) = std::fs::read_to_string(place(folder, key)?) else { return Ok(None) };
    Ok(text.split_once('\n').map(|(kind, data)| (kind.to_owned(), data.to_owned())))
}

/// Un trozo desde `from`. Con `have`, solo qué es y cuánto ocupa; o si aún está llegando.
pub fn get(folder: &Path, said: &Value) -> Result<Value, String> {
    let Some((kind, data)) = whole(folder, said["key"].as_str().unwrap_or_default())? else {
        let coming = place(folder, said["key"].as_str().unwrap_or_default())?.with_extension("llega");
        let fresh = std::fs::metadata(coming).and_then(|its| its.modified()).is_ok_and(|at| at.elapsed().is_ok_and(|past| past < Duration::from_secs(40)));
        return Ok(json!({ "none": true, "coming": fresh }));
    };
    let from = (said["from"].as_u64().unwrap_or(0) as usize).min(data.len());
    let piece = if said["have"] == true { "" } else { &data[from..(from + PIECE).min(data.len())] };
    Ok(json!({ "type": kind, "size": data.len(), "data": piece }))
}

/// Lo de hace meses se va, y si aun así ocupa demasiado, lo más viejo.
fn sweep(home: &Path) {
    let now = SystemTime::now();
    let mut all: Vec<(Duration, u64, PathBuf)> = std::fs::read_dir(home)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|one| {
            let its = one.metadata().ok()?;
            Some((now.duration_since(its.modified().ok()?).unwrap_or_default(), its.len(), one.path()))
        })
        .collect();
    all.sort_by_key(|one| one.0);
    let mut sum = 0;
    for (old, size, path) in all {
        sum += size;
        if old > LONG || sum > ALL {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn un_archivo_llega_a_trozos_y_se_da_entero() {
        let folder = std::env::temp_dir().join(format!("plus-estante-{}", std::process::id()));
        let key = "ab".repeat(20);
        put(&folder, &json!({ "key": key, "first": true, "type": "audio/ogg", "data": "QUJD" })).unwrap();
        assert_eq!(get(&folder, &json!({ "key": key })).unwrap(), json!({ "none": true, "coming": true }));
        put(&folder, &json!({ "key": key, "data": "REVG", "last": true })).unwrap();
        assert_eq!(get(&folder, &json!({ "key": key })).unwrap(), json!({ "type": "audio/ogg", "size": 8, "data": "QUJDREVG" }));
        assert_eq!(get(&folder, &json!({ "key": key, "from": 4 })).unwrap()["data"], "REVG");
        assert!(put(&folder, &json!({ "key": "../../algo", "first": true, "data": "QQ==" })).is_err());
        let _ = std::fs::remove_dir_all(&folder);
    }
}
