use bigdecimal::BigDecimal;
use num_bigint::{BigInt, Sign};
use num_integer::Integer;
use num_traits::{One, Signed, Zero};

pub(crate) const MAX_DIGITS: usize = 29;
pub(crate) const MAX_SCALE: i64 = 29;
pub(crate) const INTERNAL_SCALE: i64 = 60;

fn count_digits_str(value: &str) -> usize {
    value.chars().filter(|ch| ch.is_ascii_digit()).count()
}

pub(crate) fn validate_input_digits(value: &str) -> Result<(), String> {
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

pub(crate) fn format_decimal(value: &BigDecimal) -> Result<String, String> {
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

pub(crate) fn format_stack(stack: &[BigDecimal]) -> Result<Vec<String>, String> {
    stack.iter().map(format_decimal).collect()
}

pub(crate) fn div_with_scale(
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

pub(crate) fn rem_decimal(numer: &BigDecimal, denom: &BigDecimal) -> Result<BigDecimal, String> {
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

pub(crate) fn sqrt_decimal(value: &BigDecimal) -> Result<BigDecimal, String> {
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
        let next = div_with_scale(
            &(estimate.clone() + div_with_scale(value, &estimate, INTERNAL_SCALE)?),
            &two,
            INTERNAL_SCALE,
        )?;
        if (next.clone() - estimate.clone()).abs() <= epsilon {
            return Ok(round_to_scale(&next, MAX_SCALE));
        }
        estimate = next;
    }
    Ok(round_to_scale(&estimate, MAX_SCALE))
}

pub(crate) fn decimal_to_int(value: &BigDecimal) -> Option<BigInt> {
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

pub(crate) fn pow_decimal_int(base: BigDecimal, exp: i64) -> Result<BigDecimal, String> {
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::str::FromStr;

    fn bd(value: &str) -> BigDecimal {
        BigDecimal::from_str(value).expect("valid decimal")
    }

    #[test]
    fn validate_input_digits_rejects_overflow() {
        let too_long = "123456789012345678901234567890"; // 30 digits
        assert!(validate_input_digits(too_long).is_err());
        assert!(validate_input_digits("12345678901234567890123456789").is_ok());
        assert!(validate_input_digits("-123.45").is_ok());
    }

    #[test]
    fn format_decimal_handles_basic_and_scale() {
        assert_eq!(format_decimal(&bd("0")).unwrap(), "0");
        assert_eq!(format_decimal(&bd("12.34")).unwrap(), "12.34");
        assert_eq!(format_decimal(&bd("0.0001")).unwrap(), "0.0001");
        assert_eq!(format_decimal(&bd("-2.5")).unwrap(), "-2.5");
    }

    #[test]
    fn format_decimal_rounds_and_clamps_digits() {
        let value = bd("99999999999999999999999999999.9");
        assert!(format_decimal(&value).is_err());
        assert_eq!(format_decimal(&bd("1.23456")).unwrap(), "1.23456");
        assert_eq!(format_decimal(&bd("1.23456789123456789123456789")).unwrap(), "1.23456789123456789123456789");
        assert_eq!(
            format_decimal(&bd("1.234567891234567891234567895")).unwrap(),
            "1.234567891234567891234567895"
        );
        assert_eq!(
            format_decimal(&bd("12345678901234567890123456789")).unwrap(),
            "12345678901234567890123456789"
        );
    }

    #[test]
    fn format_decimal_trims_trailing_zeros() {
        assert_eq!(format_decimal(&bd("1.2300")).unwrap(), "1.23");
        assert_eq!(format_decimal(&bd("10.000")).unwrap(), "10");
    }

    #[test]
    fn div_with_scale_rounds_half_up() {
        let result = div_with_scale(&bd("1"), &bd("3"), 4).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "0.3333");
        let result = div_with_scale(&bd("2"), &bd("3"), 4).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "0.6667");
    }

    #[test]
    fn div_with_scale_rounds_negative_half_up() {
        let result = div_with_scale(&bd("-1"), &bd("2"), 0).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "-1");
        let result = div_with_scale(&bd("-3"), &bd("2"), 0).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "-2");
    }

    #[test]
    fn div_with_scale_rejects_zero_divisor() {
        assert!(div_with_scale(&bd("1"), &bd("0"), 4).is_err());
    }

    #[test]
    fn rem_decimal_matches_integer_remainder_with_scale() {
        let result = rem_decimal(&bd("5"), &bd("2")).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "1");
        let result = rem_decimal(&bd("5.5"), &bd("2")).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "1.5");
        let result = rem_decimal(&bd("-5"), &bd("2")).unwrap();
        assert_eq!(format_decimal(&result).unwrap(), "-1");
    }

    #[test]
    fn sqrt_decimal_behaves_for_squares_and_rounding() {
        assert_eq!(format_decimal(&sqrt_decimal(&bd("9")).unwrap()).unwrap(), "3");
        let value = sqrt_decimal(&bd("2")).unwrap();
        assert_eq!(
            format_decimal(&value).unwrap(),
            "1.4142135623730950488016887242"
        );
    }

    #[test]
    fn sqrt_decimal_rejects_negative_input() {
        assert!(sqrt_decimal(&bd("-1")).is_err());
    }

    #[test]
    fn decimal_to_int_accepts_only_integers() {
        assert_eq!(decimal_to_int(&bd("42")).unwrap().to_string(), "42");
        assert!(decimal_to_int(&bd("3.14")).is_none());
        assert_eq!(decimal_to_int(&bd("0.000")).unwrap().to_string(), "0");
        assert_eq!(decimal_to_int(&bd("-12.0")).unwrap().to_string(), "-12");
    }

    #[test]
    fn pow_decimal_int_handles_negative_exponent() {
        let value = pow_decimal_int(bd("2"), -3).unwrap();
        assert_eq!(format_decimal(&value).unwrap(), "0.125");
    }

    #[test]
    fn pow_decimal_int_handles_zero_exponent() {
        let value = pow_decimal_int(bd("0"), 0).unwrap();
        assert_eq!(format_decimal(&value).unwrap(), "1");
    }
}
