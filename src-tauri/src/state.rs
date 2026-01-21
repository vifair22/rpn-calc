use std::sync::Mutex;

use bigdecimal::BigDecimal;

pub(crate) struct AppState {
    pub(crate) stack: Mutex<Vec<BigDecimal>>,
}

#[derive(serde::Serialize)]
pub(crate) struct PopResult {
    pub(crate) stack: Vec<String>,
    pub(crate) value: Option<String>,
}
