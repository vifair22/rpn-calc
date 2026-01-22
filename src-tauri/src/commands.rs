use std::str::FromStr;

use bigdecimal::BigDecimal;
use num_traits::{One, ToPrimitive, Zero};

use crate::math::{
    decimal_to_int, div_with_scale, format_decimal, format_stack, pow_decimal_int, rem_decimal,
    sqrt_decimal, validate_input_digits, MAX_SCALE,
};
use crate::state::{AppState, PopResult};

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

fn push_inner(state: &AppState, value: &str) -> Result<Vec<String>, String> {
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

fn pop_inner(state: &AppState) -> Result<PopResult, String> {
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

fn clear_inner(state: &AppState) -> Result<Vec<String>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.clear();
    Ok(Vec::new())
}

fn apply_inner(op: &str, state: &AppState) -> Result<Vec<String>, String> {
    match op {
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

fn unary_inner(op: &str, state: &AppState) -> Result<Vec<String>, String> {
    match op {
        "inv" => unary_op(&state, "reciprocal", |value| {
            div_with_scale(&BigDecimal::one(), value, MAX_SCALE)
        }),
        "sqr" => unary_op(&state, "square", |value| Ok(value.clone() * value.clone())),
        "sqrt" => unary_op(&state, "square root", |value| sqrt_decimal(value)),
        "neg" => unary_op(&state, "negate", |value| Ok(BigDecimal::zero() - value.clone())),
        _ => Err("unknown operator".to_string()),
    }
}

fn swap_inner(state: &AppState) -> Result<Vec<String>, String> {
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

#[tauri::command]
pub(crate) fn push(value: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    push_inner(&state, &value)
}

#[tauri::command]
pub(crate) fn pop(state: tauri::State<AppState>) -> Result<PopResult, String> {
    pop_inner(&state)
}

#[tauri::command]
pub(crate) fn clear(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    clear_inner(&state)
}

#[tauri::command]
pub(crate) fn apply(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    apply_inner(&op, &state)
}

#[tauri::command]
pub(crate) fn unary(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    unary_inner(&op, &state)
}

#[tauri::command]
pub(crate) fn swap(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    swap_inner(&state)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    fn state() -> AppState {
        AppState {
            stack: Mutex::new(Vec::new()),
        }
    }

    #[test]
    fn push_rejects_empty_input() {
        let app_state = state();
        let err = push_inner(&app_state, " ").unwrap_err();
        assert_eq!(err, "value is required");
    }

    #[test]
    fn push_rejects_overflow_digits() {
        let app_state = state();
        let err = push_inner(&app_state, "123456789012345678901234567890").unwrap_err();
        assert_eq!(err, "overflow");
    }

    #[test]
    fn apply_requires_two_values() {
        let app_state = state();
        push_inner(&app_state, "1").unwrap();
        let err = apply_inner("+", &app_state).unwrap_err();
        assert_eq!(err, "need at least two values for addition");
    }

    #[test]
    fn unary_requires_one_value() {
        let app_state = state();
        let err = unary_inner("sqrt", &app_state).unwrap_err();
        assert_eq!(err, "need at least one value for square root");
    }

    #[test]
    fn swap_requires_two_values() {
        let app_state = state();
        push_inner(&app_state, "1").unwrap();
        let err = swap_inner(&app_state).unwrap_err();
        assert_eq!(err, "need at least two values to swap");
    }

    #[test]
    fn pow_requires_integer_exponent() {
        let app_state = state();
        push_inner(&app_state, "2").unwrap();
        push_inner(&app_state, "1.5").unwrap();
        let err = apply_inner("pow", &app_state).unwrap_err();
        assert_eq!(err, "exponent must be integer");
        let stack = app_state.stack.lock().unwrap();
        assert_eq!(stack.len(), 2);
    }

    #[test]
    fn apply_and_pop_flow() {
        let app_state = state();
        push_inner(&app_state, "2").unwrap();
        push_inner(&app_state, "3").unwrap();
        let result = apply_inner("*", &app_state).unwrap();
        assert_eq!(result, vec!["6"]);
        let popped = pop_inner(&app_state).unwrap();
        assert_eq!(popped.value.unwrap(), "6");
        assert!(popped.stack.is_empty());
    }

    #[test]
    fn push_rejects_invalid_number() {
        let app_state = state();
        let err = push_inner(&app_state, "not-a-number").unwrap_err();
        assert_eq!(err, "invalid number");
    }

    #[test]
    fn apply_rejects_unknown_operator() {
        let app_state = state();
        push_inner(&app_state, "1").unwrap();
        push_inner(&app_state, "2").unwrap();
        let err = apply_inner("??", &app_state).unwrap_err();
        assert_eq!(err, "unknown operator");
    }

    #[test]
    fn unary_applies_operation() {
        let app_state = state();
        push_inner(&app_state, "4").unwrap();
        let result = unary_inner("sqr", &app_state).unwrap();
        assert_eq!(result, vec!["16"]);
    }

    #[test]
    fn swap_swaps_top_two() {
        let app_state = state();
        push_inner(&app_state, "1").unwrap();
        push_inner(&app_state, "2").unwrap();
        let result = swap_inner(&app_state).unwrap();
        assert_eq!(result, vec!["2", "1"]);
    }

    #[test]
    fn clear_empties_stack() {
        let app_state = state();
        push_inner(&app_state, "1").unwrap();
        push_inner(&app_state, "2").unwrap();
        let result = clear_inner(&app_state).unwrap();
        assert!(result.is_empty());
        let stack = app_state.stack.lock().unwrap();
        assert!(stack.is_empty());
    }

    #[test]
    fn pow_rejects_out_of_range_exponent() {
        let app_state = state();
        push_inner(&app_state, "2").unwrap();
        push_inner(&app_state, "9223372036854775808").unwrap();
        let err = apply_inner("pow", &app_state).unwrap_err();
        assert_eq!(err, "exponent out of range");
        let stack = app_state.stack.lock().unwrap();
        assert_eq!(stack.len(), 2);
    }
}
