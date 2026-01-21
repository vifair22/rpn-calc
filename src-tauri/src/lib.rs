use std::str::FromStr;
use std::sync::Mutex;
use std::time::Duration;

use bigdecimal::BigDecimal;
use num_bigint::{BigInt, Sign};
use num_integer::Integer;
use num_traits::{One, Signed, ToPrimitive, Zero};
use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};
#[cfg(desktop)]
use tauri::menu::{
    AboutMetadata, ContextMenu, MenuBuilder, MenuItem, PredefinedMenuItem, SubmenuBuilder,
};
#[cfg(desktop)]
use tauri::{LogicalPosition, Position, Window};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const GITLAB_BASE: &str = "https://git.airies.net";
const GITLAB_PROJECT: &str = "vifair22%2Frpn-calc";
const RELEASES_URL: &str = "https://git.airies.net/vifair22/rpn-calc/-/releases";
const MAX_DIGITS: usize = 29;
const MAX_SCALE: i64 = 29;
const INTERNAL_SCALE: i64 = 60;

#[derive(Deserialize)]
struct Release {
    tag_name: String,
}

#[derive(Serialize, Clone)]
struct UpdateStatus {
    level: String,
    message: String,
}

struct AppState {
    stack: Mutex<Vec<BigDecimal>>,
}

#[derive(serde::Serialize)]
struct PopResult {
    stack: Vec<String>,
    value: Option<String>,
}

fn count_digits_str(value: &str) -> usize {
    value.chars().filter(|ch| ch.is_ascii_digit()).count()
}

fn validate_input_digits(value: &str) -> Result<(), String> {
    if count_digits_str(value) > MAX_DIGITS {
        Err("overflow".to_string())
    } else {
        Ok(())
    }
}

fn ten_pow(exp: u64) -> BigInt {
    let mut result = BigInt::one();
    for _ in 0..exp {
        result *= 10u8;
    }
    result
}

fn round_div(numer: BigInt, denom: BigInt) -> BigInt {
    let negative = (numer.sign() == Sign::Minus) ^ (denom.sign() == Sign::Minus);
    let numer_abs = numer.abs();
    let denom_abs = denom.abs();
    let (quot, rem) = numer_abs.div_mod_floor(&denom_abs);
    let mut rounded = quot;
    if rem * 2 >= denom_abs {
        rounded += 1;
    }
    if negative {
        -rounded
    } else {
        rounded
    }
}

fn round_to_scale(value: &BigDecimal, max_scale: i64) -> BigDecimal {
    let (mut coeff, mut scale) = value.as_bigint_and_exponent();
    if max_scale < 0 {
        return BigDecimal::new(coeff, scale);
    }
    if scale > max_scale {
        let drop = (scale - max_scale) as u64;
        let divisor = ten_pow(drop);
        let sign = coeff.sign();
        let abs_coeff = coeff.abs();
        let (quot, rem) = abs_coeff.div_mod_floor(&divisor);
        let mut rounded = quot;
        if rem * 2 >= divisor {
            rounded += 1;
        }
        coeff = if sign == Sign::Minus { -rounded } else { rounded };
        scale = max_scale;
    }
    let ten = BigInt::from(10u8);
    while scale > 0 && (&coeff % &ten).is_zero() {
        coeff /= 10;
        scale -= 1;
    }
    BigDecimal::new(coeff, scale)
}

fn clamp_for_display(value: &BigDecimal) -> Result<BigDecimal, String> {
    let (coeff, scale) = value.as_bigint_and_exponent();
    if coeff.is_zero() {
        return Ok(BigDecimal::zero());
    }
    let digits_len = coeff.abs().to_str_radix(10).len() as i64;
    let integer_digits = if scale >= 0 {
        if scale >= digits_len {
            1
        } else {
            digits_len - scale
        }
    } else {
        digits_len + (-scale)
    };
    if integer_digits > MAX_DIGITS as i64 {
        return Err("overflow".to_string());
    }
    let mut allowed_scale = (MAX_DIGITS as i64) - integer_digits;
    if allowed_scale > MAX_SCALE {
        allowed_scale = MAX_SCALE;
    }
    let rounded = round_to_scale(value, allowed_scale);
    let (rounded_coeff, rounded_scale) = rounded.as_bigint_and_exponent();
    let rounded_digits_len = rounded_coeff.abs().to_str_radix(10).len() as i64;
    let rounded_integer_digits = if rounded_scale >= 0 {
        if rounded_scale >= rounded_digits_len {
            1
        } else {
            rounded_digits_len - rounded_scale
        }
    } else {
        rounded_digits_len + (-rounded_scale)
    };
    if rounded_integer_digits > MAX_DIGITS as i64 {
        return Err("overflow".to_string());
    }
    Ok(rounded)
}

fn format_decimal(value: &BigDecimal) -> Result<String, String> {
    let rounded = clamp_for_display(value)?;
    let (coeff, exp) = rounded.as_bigint_and_exponent();
    if coeff.is_zero() {
        return Ok("0".to_string());
    }
    let sign = if coeff.sign() == Sign::Minus { "-" } else { "" };
    let digits = coeff.abs().to_str_radix(10);
    let mut output = String::new();
    if exp < 0 {
        let exp_usize = usize::try_from(-exp).map_err(|_| "overflow".to_string())?;
        output.push_str(sign);
        output.push_str(&digits);
        output.push_str(&"0".repeat(exp_usize));
    } else {
        let scale = usize::try_from(exp).map_err(|_| "overflow".to_string())?;
        if scale == 0 {
            output.push_str(sign);
            output.push_str(&digits);
        } else if digits.len() <= scale {
            output.push_str(sign);
            output.push_str("0.");
            output.push_str(&"0".repeat(scale - digits.len()));
            output.push_str(&digits);
        } else {
            let split = digits.len() - scale;
            output.push_str(sign);
            output.push_str(&digits[..split]);
            output.push('.');
            output.push_str(&digits[split..]);
        }
    }
    if count_digits_str(&output) > MAX_DIGITS {
        return Err("overflow".to_string());
    }
    Ok(output)
}

fn format_stack(stack: &[BigDecimal]) -> Result<Vec<String>, String> {
    stack.iter().map(format_decimal).collect()
}

fn div_with_scale(
    numer: &BigDecimal,
    denom: &BigDecimal,
    scale: i64,
) -> Result<BigDecimal, String> {
    if denom.is_zero() {
        return Err("division by zero".to_string());
    }
    let (a_int, a_exp) = numer.as_bigint_and_exponent();
    let (b_int, b_exp) = denom.as_bigint_and_exponent();
    let scale_a = a_exp;
    let scale_b = b_exp;
    let shift = scale + scale_b - scale_a;
    let (scaled_numer, scaled_denom) = if shift >= 0 {
        (a_int * ten_pow(shift as u64), b_int)
    } else {
        (a_int, b_int * ten_pow((-shift) as u64))
    };
    let quotient = round_div(scaled_numer, scaled_denom);
    Ok(BigDecimal::new(quotient, scale))
}

fn rem_decimal(numer: &BigDecimal, denom: &BigDecimal) -> Result<BigDecimal, String> {
    if denom.is_zero() {
        return Err("division by zero".to_string());
    }
    let (a_int, a_exp) = numer.as_bigint_and_exponent();
    let (b_int, b_exp) = denom.as_bigint_and_exponent();
    let scale_a = a_exp;
    let scale_b = b_exp;
    let mut scale = scale_a.max(scale_b);
    if scale < 0 {
        scale = 0;
    }
    let adjust_a = scale - scale_a;
    let adjust_b = scale - scale_b;
    let scaled_a = a_int * ten_pow(adjust_a as u64);
    let scaled_b = b_int * ten_pow(adjust_b as u64);
    let rem = scaled_a % scaled_b;
    Ok(BigDecimal::new(rem, scale))
}

fn sqrt_decimal(value: &BigDecimal) -> Result<BigDecimal, String> {
    if value.is_negative() {
        return Err("square root of negative".to_string());
    }
    if value.is_zero() {
        return Ok(BigDecimal::zero());
    }
    let two = BigDecimal::from(2u8);
    let mut estimate = if value > &BigDecimal::one() {
        div_with_scale(value, &two, INTERNAL_SCALE)?
    } else {
        BigDecimal::one()
    };
    let epsilon = BigDecimal::new(BigInt::one(), INTERNAL_SCALE);
    for _ in 0..100 {
        let next = div_with_scale(&(estimate.clone() + div_with_scale(value, &estimate, INTERNAL_SCALE)?), &two, INTERNAL_SCALE)?;
        if (next.clone() - estimate.clone()).abs() <= epsilon {
            return Ok(round_to_scale(&next, MAX_SCALE));
        }
        estimate = next;
    }
    Ok(round_to_scale(&estimate, MAX_SCALE))
}

fn decimal_to_int(value: &BigDecimal) -> Option<BigInt> {
    let (coeff, exp) = value.as_bigint_and_exponent();
    if exp < 0 {
        return Some(coeff * ten_pow((-exp) as u64));
    }
    let scale = exp as u64;
    let divisor = ten_pow(scale);
    if (&coeff % &divisor).is_zero() {
        Some(coeff / divisor)
    } else {
        None
    }
}

fn binary_op<F>(state: &AppState, op_name: &str, op: F) -> Result<Vec<String>, String>
where
    F: FnOnce(&BigDecimal, &BigDecimal) -> Result<BigDecimal, String>,
{
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.len() < 2 {
        return Err(format!("need at least two values for {}", op_name));
    }
    let a = stack[stack.len() - 2].clone();
    let b = stack[stack.len() - 1].clone();
    let result = op(&a, &b)?;
    format_decimal(&result)?;
    stack.pop();
    stack.pop();
    stack.push(result);
    format_stack(&stack)
}

fn unary_op<F>(state: &AppState, op_name: &str, op: F) -> Result<Vec<String>, String>
where
    F: FnOnce(&BigDecimal) -> Result<BigDecimal, String>,
{
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.is_empty() {
        return Err(format!("need at least one value for {}", op_name));
    }
    let value = stack[stack.len() - 1].clone();
    let result = op(&value)?;
    format_decimal(&result)?;
    stack.pop();
    stack.push(result);
    format_stack(&stack)
}

fn pow_decimal_int(base: BigDecimal, exp: i64) -> Result<BigDecimal, String> {
    if exp == 0 {
        return Ok(BigDecimal::one());
    }
    if exp < 0 {
        if base.is_zero() {
            return Err("division by zero".to_string());
        }
        let denom = pow_decimal_int(base, -exp)?;
        return div_with_scale(&BigDecimal::one(), &denom, MAX_SCALE);
    }
    let mut result = BigDecimal::one();
    let mut power = base;
    let mut exponent = exp;
    while exponent > 0 {
        if exponent % 2 == 1 {
            result = result * power.clone();
        }
        power = power.clone() * power;
        exponent /= 2;
    }
    Ok(result)
}

#[tauri::command]
fn push(value: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err("value is required".to_string());
    }
    validate_input_digits(trimmed)?;
    let parsed = BigDecimal::from_str(trimmed).map_err(|_| "invalid number".to_string())?;
    format_decimal(&parsed)?;
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.push(parsed);
    format_stack(&stack)
}

#[tauri::command]
fn pop(state: tauri::State<AppState>) -> Result<PopResult, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    let value = stack.pop();
    let formatted_stack = format_stack(&stack)?;
    Ok(PopResult {
        stack: formatted_stack,
        value: value.map(|value| format_decimal(&value)).transpose()?,
    })
}

#[tauri::command]
fn clear(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.clear();
    Ok(Vec::new())
}

#[tauri::command]
fn apply(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    match op.as_str() {
        "+" => binary_op(&state, "addition", |a, b| Ok(a.clone() + b.clone())),
        "-" => binary_op(&state, "subtraction", |a, b| Ok(a.clone() - b.clone())),
        "*" => binary_op(&state, "multiplication", |a, b| Ok(a.clone() * b.clone())),
        "/" => binary_op(&state, "division", |a, b| div_with_scale(a, b, MAX_SCALE)),
        "%" => binary_op(&state, "modulo", |a, b| rem_decimal(a, b)),
        "pow" => binary_op(&state, "power", |a, b| {
            let exp_int = decimal_to_int(b).ok_or_else(|| "exponent must be integer".to_string())?;
            let Some(exp) = exp_int.to_i64() else {
                return Err("exponent out of range".to_string());
            };
            pow_decimal_int(a.clone(), exp)
        }),
        _ => Err("unknown operator".to_string()),
    }
}

#[tauri::command]
fn unary(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    match op.as_str() {
        "inv" => unary_op(&state, "reciprocal", |value| {
            div_with_scale(&BigDecimal::one(), value, MAX_SCALE)
        }),
        "sqr" => unary_op(&state, "square", |value| Ok(value.clone() * value.clone())),
        "sqrt" => unary_op(&state, "square root", |value| sqrt_decimal(value)),
        "neg" => unary_op(&state, "negate", |value| Ok(BigDecimal::zero() - value.clone())),
        _ => Err("unknown operator".to_string()),
    }
}

#[tauri::command]
fn swap(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.len() < 2 {
        return Err("need at least two values to swap".to_string());
    }
    let len = stack.len();
    stack.swap(len - 1, len - 2);
    format_stack(&stack)
}

#[cfg(desktop)]
fn app_handlers() -> tauri::InvokeHandler {
    tauri::generate_handler![push, pop, clear, apply, swap, unary, show_context_menu]
}

#[cfg(not(desktop))]
fn app_handlers() -> tauri::InvokeHandler {
    tauri::generate_handler![push, pop, clear, apply, swap, unary]
}

#[cfg(desktop)]
#[tauri::command]
fn show_context_menu(
    window: Window,
    x: f64,
    y: f64,
    can_cut: bool,
    can_copy: bool,
    can_paste: bool,
) -> Result<(), String> {
    let handle = window.app_handle();
    let cut_item =
        MenuItem::with_id(handle, "context_cut", "Cut", can_cut, None::<&str>)
            .map_err(|err| err.to_string())?;
    let copy_item =
        MenuItem::with_id(handle, "context_copy", "Copy", can_copy, None::<&str>)
            .map_err(|err| err.to_string())?;
    let paste_item =
        MenuItem::with_id(handle, "context_paste", "Paste", can_paste, None::<&str>)
            .map_err(|err| err.to_string())?;
    let menu = MenuBuilder::new(handle)
        .items(&[&cut_item, &copy_item, &paste_item])
        .build()
        .map_err(|err| err.to_string())?;
    menu
        .popup_at(window, Position::Logical(LogicalPosition::new(x, y)))
        .map_err(|err| err.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .on_menu_event(|app, event| {
            let action = if event.id() == "context_cut" {
                "cut"
            } else if event.id() == "context_copy" {
                "copy"
            } else if event.id() == "context_paste" {
                "paste"
            } else {
                return;
            };
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.emit("context_menu_action", action);
            }
        })
        .setup(|app| {
            #[cfg(desktop)]
            if !cfg!(debug_assertions) {
                let handle = app.handle();
                let about = PredefinedMenuItem::about(handle, Some("RPN Calc"), Some(AboutMetadata::default()))?;
                let quit = PredefinedMenuItem::quit(handle, Some("Quit"))?;
                let app_menu = SubmenuBuilder::new(handle, "RPN Calc")
                    .item(&about)
                    .separator()
                    .item(&quit)
                    .build()?;
                let edit_menu = SubmenuBuilder::new(handle, "Edit")
                    .cut()
                    .copy()
                    .paste()
                    .build()?;
                let menu = MenuBuilder::new(handle)
                    .items(&[&app_menu, &edit_menu])
                    .build()?;
                app.set_menu(menu)?;
            }
            if let Some(window) = app.get_webview_window("main") {
                let window = window.clone();
                tauri::async_runtime::spawn(async move {
                    check_for_app_update(window).await;
                });
            }
            Ok(())
        })
        .manage(AppState {
            stack: Mutex::new(Vec::new()),
        })
        .invoke_handler(app_handlers())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}


async fn check_for_app_update(window: tauri::WebviewWindow) {
    let _ = window.emit(
        "update_status",
        UpdateStatus {
            level: "info".to_string(),
            message: "Checking for updates...".to_string(),
        },
    );
    let api_url = format!(
        "{}/api/v4/projects/{}/releases",
        GITLAB_BASE, GITLAB_PROJECT
    );
    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
    {
        Ok(client) => client,
        Err(_) => {
            let _ = window.emit(
                "update_status",
                UpdateStatus {
                    level: "warning".to_string(),
                    message: "Update check failed.".to_string(),
                },
            );
            return;
        }
    };
    let releases: Vec<Release> = match client.get(api_url).send().await {
        Ok(resp) => match resp.error_for_status() {
            Ok(ok) => match ok.json().await {
                Ok(list) => list,
                Err(_) => {
                    let _ = window.emit(
                        "update_status",
                        UpdateStatus {
                            level: "warning".to_string(),
                            message: "Update check failed.".to_string(),
                        },
                    );
                    return;
                }
            },
            Err(_) => {
                let _ = window.emit(
                    "update_status",
                    UpdateStatus {
                        level: "warning".to_string(),
                        message: "Update check failed.".to_string(),
                    },
                );
                return;
            }
        },
        Err(_) => {
            let _ = window.emit(
                "update_status",
                UpdateStatus {
                    level: "warning".to_string(),
                    message: "Update check failed.".to_string(),
                },
            );
            return;
        }
    };

    let Some(latest) = releases.first() else {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "warning".to_string(),
                message: "No releases found.".to_string(),
            },
        );
        return;
    };

    let remote = semver::Version::parse(latest.tag_name.trim_start_matches('v'))
        .unwrap_or_else(|_| semver::Version::new(0, 0, 0));
    let local = semver::Version::parse(env!("CARGO_PKG_VERSION"))
        .unwrap_or_else(|_| semver::Version::new(0, 0, 0));

    if remote <= local {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "success".to_string(),
                message: format!("Up to date ({})", latest.tag_name),
            },
        );
        return;
    }

    let _ = window.emit(
        "update_status",
        UpdateStatus {
            level: "info".to_string(),
            message: format!("New version {} available.", latest.tag_name),
        },
    );
    let proceed = window
        .dialog()
        .message(&format!(
            "Version {} is available. Would you like to update now?",
            latest.tag_name
        ))
        .title("Update Available")
        .buttons(MessageDialogButtons::YesNo)
        .blocking_show();

    if proceed {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "info".to_string(),
                message: "Opening releases page...".to_string(),
            },
        );
        let _ = webbrowser::open(RELEASES_URL);
        let _ = window.close();
    }
}
