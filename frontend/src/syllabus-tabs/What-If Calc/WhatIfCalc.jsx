import React, { useMemo, useState } from "react";
import { Alert, Card, Form, Table } from "react-bootstrap";
import { useCurrentSyllabus } from "../../context/AllSyllabiContext";
import progressBar from "../Components/reusable/ProgressBar";
import EstimatedLetterGrade from "./EstimatedLetterGrade";

function getNumber(value) {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
}

function getAssignmentRows(gradeMakeup) {
    const items = Array.isArray(gradeMakeup) ? gradeMakeup : [];

    const hasExplicitWeights = items.some((item) => {
        return getNumber(item?.weight_percentage) !== null;
    });

    const totalPoints = items.reduce((sum, item) => {
        const points = getNumber(item?.total_points);
        return sum + (points ?? 0);
    }, 0);

    return items.map((item, index) => {
        let weight = null;

        if (hasExplicitWeights) {
            weight = getNumber(item?.weight_percentage);
        } else if (totalPoints > 0) {
            const points = getNumber(item?.total_points);
            weight = points === null ? null : (points / totalPoints) * 100;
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

function getLetterGrade(percent, gradeCutoffs) {
    if (!Array.isArray(gradeCutoffs) || percent === null) {
        return null;
    }

    const ranked = gradeCutoffs
        .map((cutoff) => ({
            letter: cutoff.letter_grade,
            min: getNumber(cutoff.min_percent),
            max: getNumber(cutoff.max_percent)
        }))
        .filter((cutoff) => cutoff.letter && cutoff.min !== null)
        .sort((a, b) => b.min - a.min);

    for (let index = 0; index < ranked.length; index += 1) {
        const cutoff = ranked[index];
        const higher = ranked[index - 1] ?? null;
        if (percent + 1e-9 < cutoff.min) continue;
        if (cutoff.max === null) return cutoff.letter;
        const sharesBoundary = higher && Math.abs(cutoff.max - higher.min) < 0.051;
        if (sharesBoundary || percent <= cutoff.max + 1e-9) return cutoff.letter;
        if (higher && percent < higher.min) return null;
    }

    return null;
}

function isBlankScore(value) {
    return value === undefined || value === null || String(value).trim() === "" || isNaInput(value);
}

function formatPercent(value) {
    return `${value.toFixed(1)}%`;
}

function clampPercent(value) {
    return Math.max(0, Math.min(100, value));
}

function isNaInput(value) {
    return typeof value === "string" && value.trim().toUpperCase() === "NA";
}

function getTargetGradeOptions(gradeCutoffs) {
    if (!Array.isArray(gradeCutoffs)) {
        return [];
    }

    return gradeCutoffs
        .map((cutoff) => {
            const min = getNumber(cutoff.min_percent);

            if (!cutoff?.letter_grade || min === null) {
                return null;
            }

            return {
                label: cutoff.letter_grade,
                minPercent: min
            };
        })
        .filter(Boolean)
        .sort((a, b) => b.minPercent - a.minPercent);
}

export default function WhatIfCalculator() {
    const currentSyllabus = useCurrentSyllabus();
    const [scores, setScores] = useState({});
    const [desiredGrade, setDesiredGrade] = useState("");

    const assignmentRows = useMemo(() => {
        return getAssignmentRows(currentSyllabus?.grade_makeup);
    }, [currentSyllabus]);

    const targetGradeOptions = useMemo(() => {
        return getTargetGradeOptions(currentSyllabus?.grade_cutoffs);
    }, [currentSyllabus]);

    const selectedGrade = targetGradeOptions.some((option) => option.label === desiredGrade)
        ? desiredGrade
        : (targetGradeOptions[0]?.label ?? "");

    if (!currentSyllabus) {
        return <h1>No syllabus available</h1>;
    }

    const scoredIndexes = assignmentRows.reduce((indexes, row, index) => {
        if (row.weight === null || isBlankScore(scores[index])) return indexes;
        if (getNumber(scores[index]) === null) return indexes;
        indexes.push(index);
        return indexes;
    }, []);

    const naIndexes = assignmentRows.reduce((indexes, row, index) => {
        if (row.weight === null || !isBlankScore(scores[index])) return indexes;
        indexes.push(index);
        return indexes;
    }, []);

    const enteredWeight = scoredIndexes.reduce((sum, index) => {
        return sum + assignmentRows[index].weight;
    }, 0);

    const knownContribution = scoredIndexes.reduce((sum, index) => {
        return sum + getNumber(scores[index]) * assignmentRows[index].weight;
    }, 0);

    const remainingWeight = naIndexes.reduce((sum, index) => {
        return sum + (assignmentRows[index].weight ?? 0);
    }, 0);

    const whatIfGrade = enteredWeight > 0 ? knownContribution / enteredWeight : null;

    const letterGrade = whatIfGrade !== null
        ? getLetterGrade(whatIfGrade, currentSyllabus.grade_cutoffs)
        : null;

    const desiredCutoff = targetGradeOptions.find((option) => option.label === selectedGrade) ?? null;
    const countedWeight = enteredWeight + remainingWeight;
    const neededScoreForNa = desiredCutoff && remainingWeight > 0
        ? Math.ceil((((desiredCutoff.minPercent * countedWeight) - knownContribution) / remainingWeight) * 10 - 1e-9) / 10
        : null;
    const hasNaInputs = naIndexes.length > 0;

    const handleScoreChange = (index, value) => {
        const trimmedValue = value.trim().toUpperCase();

        if (value === "") {
            setScores((oldScores) => ({
                ...oldScores,
                [index]: ""
            }));
            return;
        }

        if (trimmedValue === "N" || trimmedValue === "NA") {
            setScores((oldScores) => ({
                ...oldScores,
                [index]: trimmedValue
            }));
            return;
        }
        //regex generated courtesy of chatgpt
        if (!/^\d*\.?\d*$/.test(value)) {
            return;
        }

        const numberValue = Number(value);

        if (Number.isNaN(numberValue)) {
            return;
        }

        setScores((oldScores) => ({
            ...oldScores,
            [index]: value
        }));
    };

    return (
        <div>


            <Card className="mb-3">
                <Card.Body>
                    <Card.Title className="h4 mb-1">
                        {currentSyllabus.course_code}: {currentSyllabus.course_title}
                    </Card.Title>
                    <p className="text-secondary mb-0">
                        Enter a score to see your grade. Blank parts don't count as zero.
                    </p>
                </Card.Body>
            </Card>

            {assignmentRows.length === 0 ? (
                <Alert variant="warning">
                    No grading information was found for this syllabus.
                </Alert>
            ) : (
                <>
                    <Card>
                        <Card.Body>
                            <Table responsive className="mb-0 align-middle">
                                <thead>
                                    <tr>
                                        <th>Assignment</th>
                                        <th>Weight</th>
                                        <th>Your Score</th>
                                        {hasNaInputs ? <th>Needed Score</th> : null}
                                    </tr>
                                </thead>
                                <tbody>
                                    {assignmentRows.map((row, index) => (
                                        <tr key={row.id}>
                                            <td>
                                                <strong>{row.title}</strong>
                                                {row.count ? (
                                                    <div className="text-secondary small">
                                                        {row.count} item{row.count === 1 ? "" : "s"}
                                                        {row.dropLowest ? `, drops lowest ${row.dropLowest}` : ""}
                                                    </div>
                                                ) : null}
                                            </td>
                                            <td>
                                                <div style={{ minWidth: "140px" }}>
                                                    {row.weight === null ? (
                                                        <div className="mb-2 text-secondary">weight not listed</div>
                                                    ) : (
                                                        <>
                                                            <div className="mb-2 fw-semibold text-dark">
                                                                {formatPercent(row.weight)}
                                                            </div>
                                                            {progressBar(clampPercent(row.weight))}
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ maxWidth: "220px" }}>
                                                <Form.Label className="visually-hidden" htmlFor={`score-${row.id}`}>
                                                    {row.title} score
                                                </Form.Label>
                                                <Form.Control
                                                    id={`score-${row.id}`}
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder="Score"
                                                    aria-label={`${row.title} score`}
                                                    value={scores[index] ?? ""}
                                                    onChange={(e) => handleScoreChange(index, e.target.value)}
                                                />
                                            </td>
                                            {hasNaInputs ? (
                                                <td>
                                                    {isBlankScore(scores[index]) && neededScoreForNa !== null ? (
                                                        <div style={{ minWidth: "140px" }}>
                                                            <div className="mb-2 fw-semibold text-dark">
                                                                {formatPercent(Math.max(0, neededScoreForNa))}
                                                            </div>
                                                            {progressBar(clampPercent(neededScoreForNa))}
                                                        </div>
                                                    ) : "—"}
                                                </td>
                                            ) : null}
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>

                    <Card className="mt-3">
                        <Card.Body className="text-center">
                            {hasNaInputs ? (
                                <>
                                    <Card.Title className="h4">Desired Grade</Card.Title>

                                    <Form.Group className="mx-auto mb-3" style={{ maxWidth: "240px" }}>
                                        <Form.Select
                                            value={selectedGrade}
                                            aria-label="Desired grade"
                                            onChange={(e) => setDesiredGrade(e.target.value)}
                                        >
                                            {targetGradeOptions.map((option) => (
                                                <option key={option.label} value={option.label}>
                                                    {option.label} ({formatPercent(option.minPercent)})
                                                </option>
                                            ))}
                                        </Form.Select>
                                    </Form.Group>

                                    {neededScoreForNa === null ? (
                                        <p className="mb-0 text-secondary">
                                            Enter a desired grade to calculate the needed score.
                                        </p>
                                    ) : neededScoreForNa > 100 ? (
                                        <p className="mb-0 text-secondary">
                                            You would need more than 100% on the blank parts to reach <strong>{selectedGrade}</strong>.
                                        </p>
                                    ) : (
                                        <>
                                            <div className="mx-auto mb-3" style={{ maxWidth: "360px" }}>
                                                {progressBar(clampPercent(neededScoreForNa))}
                                            </div>
                                            <p className="mb-0 text-secondary">
                                                To earn at least <strong>{selectedGrade}</strong>, score at least <strong>{formatPercent(Math.max(0, neededScoreForNa))}</strong> on each blank part.
                                            </p>
                                        </>
                                    )}
                                </>
                            ) : (
                                <>
                                    <Card.Title className="h4">What-If Grade</Card.Title>

                                    <div style={{ fontSize: "2rem", fontWeight: "bold" }}>
                                        {whatIfGrade === null ? "N/A" : formatPercent(whatIfGrade)}
                                    </div>

                                    {whatIfGrade !== null ? (
                                        <div className="mx-auto mb-3" style={{ maxWidth: "360px" }}>
                                            {progressBar(clampPercent(whatIfGrade))}
                                        </div>
                                    ) : null}

                                    <div className="d-flex justify-content-center">
                                        <EstimatedLetterGrade letterGrade={letterGrade} />
                                    </div>
                                </>
                            )}
                        </Card.Body>
                    </Card>
                </>
            )}
        </div>
    );
}
