function policyText(syllabus, pattern) {
    return (syllabus.policies || [])
        .filter((policy) => pattern.test(`${policy.policy_name || ''} ${policy.summary || ''}`))
        .map((policy) => policy.summary || '')
        .join(' ');
}

function firstSentence(text) {
    const sentence = text.split(/(?<=[.!])\s/)[0] || text;
    return sentence.replace(/\s+/g, ' ').trim();
}

export function summarizeRules(syllabus, cats) {
    const aiSource = policyText(syllabus, /\bai\b|generative|chatgpt/i);
    let ai = null;
    if (/prohibited unless stated otherwise/i.test(aiSource)) {
        ai = 'Prohibited unless stated otherwise';
    } else if (/restrict/i.test(aiSource) && /permit|allow/i.test(aiSource) && /web project/i.test(aiSource)) {
        ai = 'Restricted on homework and activities; allowed on the web project';
    } else if (aiSource.trim()) {
        ai = firstSentence(aiSource);
    }

    const lateSource = policyText(syllabus, /late/i);
    let late = null;
    if (/10 late days/i.test(lateSource) && /10%/.test(lateSource)) {
        late = '10 late days for homework, then −10% a day';
    } else if (lateSource.trim()) {
        late = firstSentence(lateSource);
    }

    const attendancePolicy = (syllabus.policies || []).find((policy) => /attend|participation/i.test(policy.policy_name || ''));
    const attendanceSummary = attendancePolicy?.summary || '';
    const attendanceCat = (cats || []).find((cat) => /attend/i.test(cat.name));
    const usesTopHat = (syllabus.resources || []).some((resource) => /tophat/i.test(resource.name || ''));
    let attend = null;
    if (attendanceCat && usesTopHat) {
        const weight = Math.round(attendanceCat.weight * 10) / 10;
        attend = `${Number.isInteger(weight) ? weight : weight}% of the grade, taken in TopHat`;
    } else if (/not mandatory/i.test(attendanceSummary)) {
        attend = 'Not mandatory, but noted for participation';
    } else if (/mandatory/i.test(attendanceSummary) && /four absences/i.test(attendanceSummary)) {
        attend = 'Mandatory; up to four absences';
    } else if (attendanceSummary.trim()) {
        attend = firstSentence(attendanceSummary);
    } else if (attendanceCat) {
        const weight = Math.round(attendanceCat.weight * 10) / 10;
        attend = `${Number.isInteger(weight) ? weight : weight}% of the grade`;
    }

    const hours = (syllabus.staff || [])
        .map((person) => person.officeHours || person.hours)
        .filter(Boolean)
        .map((value) => value.replace(/\s*\(or by appointment\)/ig, ' or by appt.').replace(/\s+/g, ' ').trim());

    return { ai, late, attend, hours: hours.join('; ') };
}
