use std::sync::Mutex;

struct AppState {
    stack: Mutex<Vec<f64>>,
}

fn binary_op<F>(state: &AppState, op_name: &str, op: F) -> Result<Vec<f64>, String>
where
    F: FnOnce(f64, f64) -> Result<f64, String>,
{
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.len() < 2 {
        return Err(format!("need at least two values for {}", op_name));
    }
    let b = stack.pop().expect("checked len");
    let a = stack.pop().expect("checked len");
    let result = op(a, b)?;
    stack.push(result);
    Ok(stack.clone())
}

#[tauri::command]
fn push(value: String, state: tauri::State<AppState>) -> Result<Vec<f64>, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err("value is required".to_string());
    }
    let parsed = trimmed
        .parse::<f64>()
        .map_err(|_| "invalid number".to_string())?;
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.push(parsed);
    Ok(stack.clone())
}

#[tauri::command]
fn pop(state: tauri::State<AppState>) -> Result<Vec<f64>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.pop();
    Ok(stack.clone())
}

#[tauri::command]
fn clear(state: tauri::State<AppState>) -> Result<Vec<f64>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.clear();
    Ok(stack.clone())
}

#[tauri::command]
fn apply(op: String, state: tauri::State<AppState>) -> Result<Vec<f64>, String> {
    match op.as_str() {
        "+" => binary_op(&state, "addition", |a, b| Ok(a + b)),
        "-" => binary_op(&state, "subtraction", |a, b| Ok(a - b)),
        "*" => binary_op(&state, "multiplication", |a, b| Ok(a * b)),
        "/" => binary_op(&state, "division", |a, b| {
            if b == 0.0 {
                Err("division by zero".to_string())
            } else {
                Ok(a / b)
            }
        }),
        _ => Err("unknown operator".to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState {
            stack: Mutex::new(Vec::new()),
        })
        .invoke_handler(tauri::generate_handler![push, pop, clear, apply])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
