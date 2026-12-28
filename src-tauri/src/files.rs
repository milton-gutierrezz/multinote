use std::{
    borrow::Cow,
    fs,
    io::{self, Write},
    path::Path,
};
use tauri::{
    ipc::{InvokeBody, Request},
    AppHandle, Manager,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::{FilePath, FsExt, OpenOptions};

const BACKUP_FOLDER: &str = "respaldos";
const BACKUPS_KEPT: usize = 10;

// Pide una ubicación y guarda el archivo. Devuelve false si se cancela.
// El contenido llega como bytes: imágenes y PDF no caben en un argumento de texto.
#[tauri::command]
pub async fn export_file(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let contents = body_bytes(request.body()).ok_or("contenido no admitido")?;
    let header = |key: &str| {
        request
            .headers()
            .get(key)
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default()
    };
    let (label, extension) = match header("x-kind") {
        "json" => ("Respaldo de Multinote", "json"),
        "md" => ("Markdown", "md"),
        "png" => ("Imagen PNG", "png"),
        "pdf" => ("Documento PDF", "pdf"),
        _ => return Err("formato no admitido".into()),
    };
    let name = decode_name(header("x-name"));
    let selected = app
        .dialog()
        .file()
        .set_file_name(format!("{name}.{extension}"))
        .add_filter(label, &[extension])
        .blocking_save_file();
    let Some(file) = selected else {
        return Ok(false);
    };
    save_to(&app, file, &contents).map_err(|error| error.to_string())?;
    Ok(true)
}

// En escritorio llega una ruta. Android entrega una dirección content:// que solo abre el sistema.
fn save_to(app: &AppHandle, file: FilePath, contents: &[u8]) -> io::Result<()> {
    if let Some(path) = file.as_path() {
        return write_atomic(path, contents);
    }
    let mut options = OpenOptions::new();
    options.read(false).write(true).truncate(true).create(true);
    let mut target = app.fs().open(file, options)?;
    target.write_all(contents)?;
    target.flush()
}

// En Android los bytes llegan como una lista de números
fn body_bytes(body: &InvokeBody) -> Option<Cow<'_, [u8]>> {
    match body {
        InvokeBody::Raw(bytes) => Some(Cow::Borrowed(bytes)),
        InvokeBody::Json(value) => value
            .as_array()?
            .iter()
            .map(|item| item.as_u64().and_then(|number| u8::try_from(number).ok()))
            .collect::<Option<Vec<u8>>>()
            .map(Cow::Owned),
    }
}

// Deshace encodeURIComponent. Solo propone un nombre: la ruta la elige siempre la persona.
fn decode_name(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut output = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        let decoded = (bytes[index] == b'%')
            .then(|| value.get(index + 1..index + 3))
            .flatten()
            .and_then(|pair| u8::from_str_radix(pair, 16).ok());
        output.push(decoded.unwrap_or(bytes[index]));
        index += if decoded.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&output).into_owned()
}

// Un respaldo por día en la carpeta de datos de la app; se conservan los más recientes
#[tauri::command]
pub async fn write_backup(app: AppHandle, day: String, contents: String) -> Result<(), String> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join(BACKUP_FOLDER);
    save_backup(&folder, &day, &contents).map_err(|error| error.to_string())
}

fn save_backup(folder: &Path, day: &str, contents: &str) -> io::Result<()> {
    // El día llega de la interfaz: solo se acepta AAAA-MM-DD para no salir de la carpeta
    if day.len() != 10 || !day.chars().all(|c| c.is_ascii_digit() || c == '-') {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "fecha no válida",
        ));
    }
    fs::create_dir_all(folder)?;
    write_atomic(
        &folder.join(format!("notas-{day}.json")),
        contents.as_bytes(),
    )?;

    let mut backups: Vec<_> = fs::read_dir(folder)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("notas-") && name.ends_with(".json"))
        })
        .collect();
    backups.sort();
    for old in backups.iter().rev().skip(BACKUPS_KEPT) {
        fs::remove_file(old)?;
    }
    Ok(())
}

// Escribe en un archivo temporal y lo renombra: un corte de luz no deja un archivo a medias
fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(".tmp");
    let temporary = path.with_file_name(name);
    let mut file = fs::File::create(&temporary)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    drop(file);
    fs::rename(&temporary, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_recent_backups() {
        let folder = std::env::temp_dir().join(format!("notas-test-{}", std::process::id()));
        for day in 10..25 {
            save_backup(&folder, &format!("2026-12-{day}"), "{}").unwrap();
        }
        save_backup(&folder, "2026-12-24", "{\"nuevo\":true}").unwrap();
        let count = fs::read_dir(&folder).unwrap().count();
        let latest = fs::read_to_string(folder.join("notas-2026-12-24.json")).unwrap();
        fs::remove_dir_all(&folder).unwrap();
        assert_eq!(count, BACKUPS_KEPT);
        assert_eq!(latest, "{\"nuevo\":true}");
    }

    #[test]
    fn decodes_export_names() {
        assert_eq!(decode_name("Caf%C3%A9%20y%20t%C3%A9"), "Café y té");
        assert_eq!(decode_name("100%"), "100%");
        assert_eq!(decode_name("%zz%é"), "%zz%é");
    }

    #[test]
    fn rejects_paths_as_dates() {
        assert!(save_backup(&std::env::temp_dir(), "../../../a", "{}").is_err());
    }
}
