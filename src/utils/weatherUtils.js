export function groupByCalendarDay(entries) {
    const map = new Map();

    entries.forEach((entry) => {
        const dateOnly = entry.date.toISOString().slice(0, 10);
        if (!map.has(dateOnly)) {
            map.set(dateOnly, []);
        }
        map.get(dateOnly).push(entry);
    });

    return Array.from(map.entries())
        .map(([dateStr, dayEntries]) => ({
            dateStr,
            date: new Date(dateStr),
            entries: dayEntries,
        }))
        .sort((a, b) => a.date - b.date);
}

function hoursBetween(entries, startHour, endHour) {
    return entries.filter((e) => {
        const h = e.date.getHours();
        return h >= startHour && h < endHour;
    });
}

function aggregatePart(entries) {
    if (!entries.length) return null;

    const avg = (field) =>
        Math.round(
            entries.reduce((sum, item) => sum + item[field], 0) / entries.length,
        );

    return {
        temperature_2m: avg('temperature_2m'),
        surface_pressure: avg('surface_pressure'),
        wind_speed_10m: avg('wind_speed_10m'),
        weather_code: entries[0].weather_code,
    };
}

export function buildDayPartsForRange(groupedDays) {
    const result = [];

    for (let i = 0; i < groupedDays.length; i++) {
        const current = groupedDays[i];
        const next = groupedDays[i + 1]; // может быть undefined

        const currentEntries = current.entries;
        const nextEntries = next ? next.entries : [];

        const morningEntries = hoursBetween(currentEntries, 4, 10);
        const dayEntries = hoursBetween(currentEntries, 10, 16);
        const eveningEntries = hoursBetween(currentEntries, 16, 22);

        const nightCurrent = hoursBetween(currentEntries, 22, 24);
        const nightNext = hoursBetween(nextEntries, 0, 4);
        const nightEntries = [...nightCurrent, ...nightNext];

        result.push({
            date: current.date,
            parts: {
                morning: aggregatePart(morningEntries),
                day: aggregatePart(dayEntries),
                evening: aggregatePart(eveningEntries),
                night: aggregatePart(nightEntries),
            },
        });
    }

    return result;
}

export function describeWeatherCode(code) {
    if (code == null) return 'Нет данных';

    if (code === 0) return 'Ясно';
    if (code === 1 || code === 2 || code === 3) return 'Переменная облачность';
    if (code === 45 || code === 48) return 'Туман';
    if (code === 51 || code === 53 || code === 55) return 'Морось';
    if (code === 61 || code === 63 || code === 65) return 'Дождь';
    if (code === 66 || code === 67) return 'Ледяной дождь';
    if (code === 71 || code === 73 || code === 75) return 'Снег';
    if (code === 77) return 'Сильный снегопад';
    if (code === 80 || code === 81 || code === 82) return 'Ливень';
    if (code === 95 || code === 96 || code === 99) return 'Гроза';

    return `Погода (код ${code})`;
}