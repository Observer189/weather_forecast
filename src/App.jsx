
import { useEffect, useMemo, useState } from 'react';
import { PREDEFINED_CITIES } from './config/cities';
import {
    getDefaultDateRange,
    getWeatherByCoordinatesWithRange,
} from './api/openMeteo';
import {
    describeWeatherCode,
} from './utils/weatherUtils';

function formatDateInputValue(dateStr) {
    return dateStr;
}

function formatDayTitle(date, locale = 'ru-RU') {
    // Вторник, 14 апреля
    return date.toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
}

const MAX_FORECAST_DAYS = 16;

function getMaxAllowedDate() {
    const d = new Date();
    d.setDate(d.getDate() + MAX_FORECAST_DAYS);
    return d.toISOString().slice(0, 10);
}

const maxDate = getMaxAllowedDate();

function App() {
    const [selectedCityId, setSelectedCityId] = useState(PREDEFINED_CITIES[0].id);
    const defaultRange = useMemo(() => getDefaultDateRange(), []);
    const [startDate, setStartDate] = useState(defaultRange.start);
    const [endDate, setEndDate] = useState(defaultRange.end);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [weatherData, setWeatherData] = useState(null);


    const selectedCity = useMemo(
        () => PREDEFINED_CITIES.find((c) => c.id === selectedCityId),
        [selectedCityId],
    );

    const [dateError, setDateError] = useState('');


    useEffect(() => {
        if (new Date(startDate) > new Date(endDate)) {
            setDateError('Дата «С» не может быть позже даты «По».');
        } else {
            setDateError('');
        }
    }, [startDate, endDate]);

    useEffect(() => {
        if (!selectedCity) return;
        loadWeather(selectedCity, startDate, endDate);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCityId, startDate, endDate]);

    async function loadWeather(city, start, end) {
        try {
            setLoading(true);
            setError('');
            const data = await getWeatherByCoordinatesWithRange(
                city.latitude,
                city.longitude,
                start,
                end,
            );
            console.log(
                'DEBUG hourly:',
                JSON.stringify(
                    {
                        startDate,
                        endDate,
                        city: selectedCity?.name,
                        times: data.hourly.time.slice(0, 24),
                    },
                    null,
                    2,
                ),
            );
            setWeatherData(data);
        } catch (e) {
            console.error(e);
            setError(e.message || 'Не удалось загрузить погоду');
        } finally {
            setLoading(false);
        }
    }

    const daysWithParts = useMemo(() => {
        if (!weatherData || !weatherData.hourly) return [];

        const startD = new Date(startDate);
        const endD = new Date(endDate);
        if (startD > endD) return [];

        const {
            time,
            temperature_2m,
            surface_pressure,
            weather_code,
            wind_speed_10m,
        } = weatherData.hourly;

        const rawEntries = [];
        for (let i = 0; i < time.length; i++) {
            rawEntries.push({
                date: new Date(time[i]),
                temperature_2m: temperature_2m[i],
                surface_pressure: surface_pressure[i],
                weather_code: weather_code[i],
                wind_speed_10m: wind_speed_10m[i],
            });
        }

        const start = new Date(startDate);
        const end = new Date(endDate);

        end.setHours(23, 59, 59, 999);

        const filtered = rawEntries.filter(
            (e) => e.date >= start && e.date <= end,
        );


        const byDay = new Map();
        filtered.forEach((entry) => {
            const key = entry.date.toISOString().slice(0, 10);
            if (!byDay.has(key)) byDay.set(key, []);
            byDay.get(key).push(entry);
        });

        const days = Array.from(byDay.entries())
            .map(([dateStr, entries]) => ({
                dateStr,
                date: new Date(dateStr),
                entries,
            }))
            .sort((a, b) => a.date - b.date);

        const result = [];

        for (let i = 0; i < days.length; i++) {
            const current = days[i];
            const next = days[i + 1];

            const currentEntries = current.entries;
            const nextEntries = next ? next.entries : [];

            const morningEntries = currentEntries.filter((e) => {
                const h = e.date.getHours();
                return h >= 4 && h < 10;
            });

            const dayEntries = currentEntries.filter((e) => {
                const h = e.date.getHours();
                return h >= 10 && h < 16;
            });

            const eveningEntries = currentEntries.filter((e) => {
                const h = e.date.getHours();
                return h >= 16 && h < 22;
            });

            const nightCurrent = currentEntries.filter((e) => {
                const h = e.date.getHours();
                return h >= 22 && h < 24;
            });

            const nightNext = nextEntries.filter((e) => {
                const h = e.date.getHours();
                return h >= 0 && h < 4;
            });

            const nightEntries = [...nightCurrent, ...nightNext];

            const aggregate = (entries) => {
                if (!entries.length) return null;
                const avg = (field) =>
                    Math.round(
                        entries.reduce((sum, item) => sum + item[field], 0) /
                        entries.length,
                    );
                return {
                    temperature_2m: avg('temperature_2m'),
                    surface_pressure: avg('surface_pressure'),
                    wind_speed_10m: avg('wind_speed_10m'),
                    weather_code: entries[0].weather_code,
                };
            };

            result.push({
                date: current.date,
                parts: {
                    morning: aggregate(morningEntries),
                    day: aggregate(dayEntries),
                    evening: aggregate(eveningEntries),
                    night: aggregate(nightEntries),
                },
            });
        }

        return result;
    }, [weatherData, startDate, endDate]);

    return (
        <div style={{ maxWidth: 900, margin: '0 auto', padding: 16, fontFamily: 'sans-serif' }}>
            <h1>Прогноз погоды</h1>

            <section style={{ marginBottom: 16 }}>
                <label>
                    Город:{' '}
                    <select
                        value={selectedCityId}
                        onChange={(e) => setSelectedCityId(e.target.value)}
                    >
                        {PREDEFINED_CITIES.map((city) => (
                            <option key={city.id} value={city.id}>
                                {city.name}
                            </option>
                        ))}
                    </select>
                </label>
            </section>

            <section style={{ marginBottom: 16 }}>
                <label style={{ marginRight: 8 }}>
                    С даты:{' '}
                    <input
                        type="date"
                        value={formatDateInputValue(startDate)}
                        onChange={(e) => setStartDate(e.target.value)}
                    />
                </label>

                <label>
                    По дату:{' '}
                    <input
                        type="date"
                        value={formatDateInputValue(endDate)}
                        onChange={(e) => setEndDate(e.target.value)}
                    />
                </label>
            </section>

            {loading && <p>Загрузка...</p>}
            {error && (
                <p style={{ color: 'red' }}>
                    {error.includes('Open-Meteo')
                        ? 'Для выбранного периода прогноз недоступен (слишком далеко в будущем).'
                        : error}
                </p>
            )}

            {!loading && !error && daysWithParts.length === 0 && (
                <p>Нет данных для выбранного диапазона.</p>
            )}

            {!loading &&
                !error &&
                daysWithParts.map((day) => (
                    <DayForecast key={day.date.toISOString()} day={day} />
                ))}
        </div>
    );
}

function DayForecast({ day }) {
    const title = formatDayTitle(day.date);

    return (
        <section
            style={{
                marginBottom: 24,
                padding: 12,
                borderRadius: 8,
                border: '1px solid #ddd',
            }}
        >
            <h2 style={{ marginTop: 0 }}>{title}</h2>

            <div style={{ display: 'flex', gap: 12, overflowX: 'auto' }}>
                <PartCard label="Утро" data={day.parts.morning} />
                <PartCard label="День" data={day.parts.day} />
                <PartCard label="Вечер" data={day.parts.evening} />
                <PartCard label="Ночь" data={day.parts.night} />
            </div>
        </section>
    );
}

function PartCard({ label, data }) {
    if (!data) {
        return (
            <div
                style={{
                    minWidth: 160,
                    padding: 8,
                    borderRadius: 6,
                    border: '1px solid #eee',
                    background: '#fafafa',
                }}
            >
                <h3 style={{ marginTop: 0 }}>{label}</h3>
                <p>Нет данных</p>
            </div>
        );
    }

    return (
        <div
            style={{
                minWidth: 160,
                padding: 8,
                borderRadius: 6,
                border: '1px solid #eee',
                background: '#f7f7ff',
            }}
        >
            <h3 style={{ marginTop: 0 }}>{label}</h3>
            <p>Температура: {data.temperature_2m} °C</p>
            <p>Ветер: {data.wind_speed_10m} м/с</p>
            <p>Давление: {data.surface_pressure} гПа</p>
            <p>Осадки: {describeWeatherCode(data.weather_code)}</p>
        </div>
    );
}

export default App;
