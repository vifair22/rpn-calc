use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const GITLAB_BASE: &str = "https://git.airies.net";
const GITLAB_PROJECT: &str = "vifair22%2Frpn-calc";
const RELEASES_URL: &str = "https://git.airies.net/vifair22/rpn-calc/-/releases";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
}

#[derive(Serialize, Clone)]
struct UpdateStatus {
    level: String,
    message: String,
}

fn parse_version(tag: &str) -> semver::Version {
    semver::Version::parse(tag.trim_start_matches('v'))
        .unwrap_or_else(|_| semver::Version::new(0, 0, 0))
}

fn is_newer(remote_tag: &str, local: &semver::Version) -> bool {
    parse_version(remote_tag) > *local
}

pub(crate) async fn check_for_app_update(window: tauri::WebviewWindow) {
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

    let local = parse_version(env!("CARGO_PKG_VERSION"));
    if !is_newer(&latest.tag_name, &local) {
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
        #[cfg(not(any(target_os = "ios", target_os = "android")))]
        {
            let _ = window.close();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_version_strips_v_prefix() {
        let version = parse_version("v1.2.3");
        assert_eq!(version, semver::Version::new(1, 2, 3));
    }

    #[test]
    fn parse_version_invalid_defaults_to_zero() {
        let version = parse_version("not-a-version");
        assert_eq!(version, semver::Version::new(0, 0, 0));
    }

    #[test]
    fn is_newer_compares_versions() {
        let local = semver::Version::new(1, 2, 3);
        assert!(is_newer("1.2.4", &local));
        assert!(!is_newer("1.2.3", &local));
        assert!(!is_newer("0.9.9", &local));
    }
}
