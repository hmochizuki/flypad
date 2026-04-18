use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Position {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Size {
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct StickyNote {
    pub id: String,
    pub title: String,
    pub content: String,
    pub color: String,
    pub position: Position,
    pub size: Size,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub executable_command: Option<String>,
}

impl StickyNote {
    pub fn new(id: String, x: f64, y: f64) -> Self {
        let now = chrono::Utc::now().to_rfc3339();
        Self {
            id,
            title: String::new(),
            content: String::new(),
            color: "yellow".to_string(),
            position: Position { x, y },
            size: Size {
                width: 160.0,
                height: 110.0,
            },
            created_at: now.clone(),
            updated_at: now,
            executable_command: None,
        }
    }
}
