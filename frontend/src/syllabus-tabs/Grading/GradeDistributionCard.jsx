import React from 'react';
import { Card } from 'react-bootstrap';
import progressBar from '../Components/reusable/ProgressBar';

function getNumber(value) {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
}

function getPercentRows(items) {
    const hasExplicitWeights = items.some((item) => getNumber(item?.weight_percentage) !== null);
    const totalPoints = items.reduce((sum, item) => sum + (getNumber(item?.total_points) ?? 0), 0);

    return items.map((item) => {
        const stated = getNumber(item?.weight_percentage);
        if (stated !== null) return { ...item, percent: stated };
        if (!hasExplicitWeights && totalPoints > 0 && getNumber(item?.total_points) !== null) {
            return { ...item, percent: (getNumber(item.total_points) / totalPoints) * 100 };
        }
        return { ...item, percent: null };
    });
}

function formatPercent(value) {
    return `${Math.round(value)}%`;
}

export function GradeDistributionCard({ gradeMakeup }) {
    const items = Array.isArray(gradeMakeup) ? gradeMakeup : [];
    const rows = getPercentRows(items);

    return (
        <Card>
            <Card.Body className="p-4 p-md-5">
                <Card.Title className="h4 mb-4">Grade Distribution</Card.Title>

                {rows.length === 0 ? (
                    <p className="mb-0 text-muted">No grade makeup data available.</p>
                ) : (
                    rows.map((item, index) => {
                        const label = item.assignment_category ?? 'Uncategorized';
                        const missing = item.percent === null;

                        return (
                            <div key={`${label}-${index}`} className={index < rows.length - 1 ? 'mb-4' : ''}>
                                <div className="d-flex justify-content-between align-items-end mb-2">
                                    <span style={{ fontWeight: 'bold', fontSize: '1rem' }}>
                                        {label}
                                    </span>
                                    <span style={{ color: missing ? '#686B72' : '#1f5be6', fontWeight: 700, fontSize: '1rem' }}>
                                        {missing ? 'weight not listed' : formatPercent(item.percent)}
                                    </span>
                                </div>

                                {missing ? null : progressBar(Math.max(0, Math.min(item.percent, 100)))}
                            </div>
                        );
                    })
                )}
            </Card.Body>
        </Card>
    );
}
