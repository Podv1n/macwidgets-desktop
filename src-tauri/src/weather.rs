use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct City {
    pub name: String,
    pub country: Option<String>,
    pub admin1: Option<String>,
    pub latitude: f64,
    pub longitude: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Daily {
    pub date: String,
    pub code: i32,
    pub max: f64,
    pub min: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Weather {
    pub temp: f64,
    pub feels: f64,
    pub humidity: f64,
    pub wind: f64,
    pub code: i32,
    pub is_day: bool,
    pub city: String,
    pub daily: Vec<Daily>,
}

#[derive(Deserialize)]
struct GeoItem {
    name: String,
    latitude: f64,
    longitude: f64,
    country: Option<String>,
    admin1: Option<String>,
}

#[derive(Deserialize)]
struct GeoResp {
    results: Option<Vec<GeoItem>>,
}

#[derive(Deserialize)]
struct Current {
    temperature_2m: f64,
    apparent_temperature: f64,
    relative_humidity_2m: f64,
    weather_code: i32,
    wind_speed_10m: f64,
    is_day: i32,
}

#[derive(Deserialize)]
struct DailyRaw {
    time: Vec<String>,
    weather_code: Vec<i32>,
    temperature_2m_max: Vec<f64>,
    temperature_2m_min: Vec<f64>,
}

#[derive(Deserialize)]
struct Forecast {
    current: Current,
    daily: DailyRaw,
}

fn client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(15))
            .build()
            .expect("http client")
    })
}

fn cache() -> &'static Mutex<HashMap<String, (Instant, Weather)>> {
    static CACHE: OnceLock<Mutex<HashMap<String, (Instant, Weather)>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub async fn search_city(q: String) -> Result<Vec<City>, String> {
    let resp = client()
        .get("https://geocoding-api.open-meteo.com/v1/search")
        .query(&[
            ("name", q.as_str()),
            ("count", "6"),
            ("language", "ru"),
            ("format", "json"),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?;
    let data: GeoResp = resp.json().await.map_err(|e| e.to_string())?;
    Ok(data
        .results
        .unwrap_or_default()
        .into_iter()
        .map(|c| City {
            name: c.name,
            country: c.country,
            admin1: c.admin1,
            latitude: c.latitude,
            longitude: c.longitude,
        })
        .collect())
}

pub async fn get_weather(lat: f64, lon: f64, city: String) -> Result<Weather, String> {
    let key = format!("{lat:.2},{lon:.2}");
    if let Ok(cache) = cache().lock() {
        if let Some((at, w)) = cache.get(&key) {
            if at.elapsed() < Duration::from_secs(15 * 60) {
                let mut w = w.clone();
                w.city = city;
                return Ok(w);
            }
        }
    }

    let resp = client()
        .get("https://api.open-meteo.com/v1/forecast")
        .query(&[
            ("latitude", lat.to_string()),
            ("longitude", lon.to_string()),
            (
                "current",
                "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m".into(),
            ),
            (
                "daily",
                "weather_code,temperature_2m_max,temperature_2m_min".into(),
            ),
            ("timezone", "auto".into()),
            ("forecast_days", "4".into()),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?;
    let data: Forecast = resp.json().await.map_err(|e| e.to_string())?;

    let mut daily = Vec::new();
    let n = data
        .daily
        .time
        .len()
        .min(data.daily.weather_code.len())
        .min(data.daily.temperature_2m_max.len())
        .min(data.daily.temperature_2m_min.len());
    for i in 0..n {
        daily.push(Daily {
            date: data.daily.time[i].clone(),
            code: data.daily.weather_code[i],
            max: data.daily.temperature_2m_max[i],
            min: data.daily.temperature_2m_min[i],
        });
    }

    let weather = Weather {
        temp: data.current.temperature_2m,
        feels: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m,
        wind: data.current.wind_speed_10m,
        code: data.current.weather_code,
        is_day: data.current.is_day == 1,
        city,
        daily,
    };

    if let Ok(mut cache) = cache().lock() {
        cache.insert(key, (Instant::now(), weather.clone()));
    }
    Ok(weather)
}
