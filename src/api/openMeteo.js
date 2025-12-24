const GEO_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_BASE_URL = 'https://api.open-meteo.com/v1/forecast';

function formatDate(date) {
    return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function getDefaultDateRange() {
    const today = new Date();
    const end = new Date();
    end.setDate(today.getDate() + 7);
    return {
        start: formatDate(today),
        end: formatDate(end),
    };
}

export async function getWeatherByCoordinatesWithRange(
    latitude,
    longitude,
    startDate,
    endDate,
) {
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        throw new Error('Некорректные координаты');
    }

    const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        timezone: 'auto',
        start_date: startDate,
        end_date: endDate,
        hourly: 'temperature_2m,surface_pressure,weather_code,wind_speed_10m',
    });

    const url = `${WEATHER_BASE_URL}?${params.toString()}`;
    const res = await fetch(url);

    let data;
    try {
        data = await res.json();
    } catch {
        throw new Error('Некорректный ответ сервера Open-Meteo');
    }

    // Если сервер явно сообщил об ошибке
    if (data && data.error) {
        // например: { "error": true, "reason": "..." }
        throw new Error(
            data.reason || 'Сервер Open-Meteo вернул ошибку для выбранных дат',
        );
    }

    if (!res.ok) {
        throw new Error('Ошибка при запросе погоды Open-Meteo');
    }

    if (!data.hourly || !data.hourly.time || data.hourly.time.length === 0) {
        return {
            latitude: data.latitude,
            longitude: data.longitude,
            timezone: data.timezone,
            hourly: null,
            hourly_units: data.hourly_units || null,
        };
    }

    return {
        latitude: data.latitude,
        longitude: data.longitude,
        timezone: data.timezone,
        hourly: data.hourly,
        hourly_units: data.hourly_units || null,
    };
}