import React from "react";
import { Card, Table } from "react-bootstrap";

function formatClock(time) {
    if (!time || typeof time !== "string" || !time.includes(":")) return null;
    const [hourText, minuteText] = time.split(":");
    const hours = Number(hourText);
    const minutes = Number(minuteText);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
    const suffix = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 || 12;
    return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function ClassMeetingTimesCard(props) {
    const classSessions = props.classSessions ?? [];

    return (
        <Card className="h-100">
            <Card.Body className="p-4 p-md-5">
                <Card.Title className="h4 mb-4">Class Sessions</Card.Title>
                {classSessions.length === 0 ? (
                    <p className="mb-0 text-muted">No class sessions found.</p>
                ) : (
                    <>
                        <Table responsive hover className="mb-3 align-middle">
                            <thead className="bg-light">
                                <tr>
                                    <th className="text-muted fw-normal py-3 px-4 border-bottom">Type</th>
                                    <th className="text-muted fw-normal py-3 px-4 border-bottom">Day</th>
                                    <th className="text-muted fw-normal py-3 px-4 border-bottom">Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {classSessions.map((session, index) => {
                                    const start = formatClock(session.start_time_24h);
                                    const end = formatClock(session.end_time_24h);
                                    return (
                                        <tr key={`${session.type}-${session.day_of_week}-${index}`}>
                                            <td className="px-4 py-3 align-middle">{session.type ?? "Class"}</td>
                                            <td className="px-4 py-3 align-middle fw-semibold text-dark">
                                                {session.day_of_week ?? "Not listed"}
                                            </td>
                                            <td className="px-4 py-3 align-middle">
                                                {start && end ? `${start} – ${end}` : "Not listed"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                        <p className="mb-0 text-muted">
                            The syllabus doesn't give the first or last day of class, so lectures aren't added to your calendar.
                        </p>
                    </>
                )}
            </Card.Body>
        </Card>
    );
}
