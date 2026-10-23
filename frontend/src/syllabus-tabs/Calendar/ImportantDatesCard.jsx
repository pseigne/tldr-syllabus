import React from "react";
import { Card, Table } from "react-bootstrap";
import AddToCalendar from "../../functions/addToCalendarButton";

export function ImportantDatesCard(props) {
    const importantDates = props.importantDates ?? [];

    const formatDate = (dateIso) => {
        if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
        const date = new Date(`${dateIso}T00:00:00`);
        if (Number.isNaN(date.getTime())) return null;
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    };

    return (
        <Card className="h-100 shadow-sm">
            <Card.Body>
                <Card.Title className="mb-3">Important Dates</Card.Title>
                
                {importantDates.length === 0 ? (
                    <p className="mb-0 text-muted">No important dates found.</p>
                ) : (
                    <Table responsive hover className="mb-0 align-middle">
                        <thead>
                            <tr>
                                <th>Event</th>
                                <th>Date</th>
                                <th className="text-end">Add to Calendar</th>
                            </tr>
                        </thead>
                        <tbody>
                            {importantDates.map((item, index) => {
                                const dateLabel = formatDate(item.date_iso);
                                return (
                                <tr key={`${item.event}-${index}`}>
                                    <td className="fw-medium">{item.event}</td>
                                    <td>{dateLabel ?? item.date_text ?? "Date not listed"}</td>
                                    <td className="text-end">
                                        {dateLabel ? (
                                            <AddToCalendar
                                                event={item.event}
                                                date={item.date_iso}
                                                variant="primary"
                                                buttonText="Add"
                                            />
                                        ) : (
                                            <span className="text-muted">Not listed</span>
                                        )}
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </Table>
                )}
            </Card.Body>
        </Card>
    );
}