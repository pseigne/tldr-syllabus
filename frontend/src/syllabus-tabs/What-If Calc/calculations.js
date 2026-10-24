export function getNumber(value) {
    if (value == null || String(value).trim() === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function getAssignmentRows(gradeMakeup) {
    const items = Array.isArray(gradeMakeup) ? gradeMakeup : [];

    const hasExplicitWeights = items.some((item) => {
        return getNumber(item?.weight_percentage) !== null;
    });

    const totalPoints = items.reduce((sum, item) => {
        const points = getNumber(item?.total_points);
        return sum + (points ?? 0);
    }, 0);

    return items.map((item, index) => {
        let weight = 0;

        if (hasExplicitWeights) {
            weight = getNumber(item?.weight_percentage) ?? 0;
        } else if (totalPoints > 0) {
            const points = getNumber(item?.total_points) ?? 0;
            weight = (points / totalPoints) * 100;
        }

        return {
            id: `${item.assignment_category ?? "assignment"}-${index}`,
            title: item.assignment_category ?? "Assignment",
            count: item.count,
            dropLowest: item.drop_lowest,
            weight
        };
    });
}

export function getLetterGrade(percent, gradeCutoffs) {
    if (!Array.isArray(gradeCutoffs)) {
        return null;
    }

    return [...gradeCutoffs]
        .filter((cutoff) => getNumber(cutoff.min_percent) !== null)
        .sort((a, b) => Number(b.min_percent) - Number(a.min_percent))
        .find((cutoff) => {
            const min = getNumber(cutoff.min_percent);
            const max = getNumber(cutoff.max_percent);
            return percent >= min && (max === null || percent <= max);
        })?.letter_grade ?? null;
}

export function getDefaultScores(assignmentRows) {
    return assignmentRows.reduce((defaults, _row, index) => {
        defaults[index] = "";
        return defaults;
    }, {});
}
