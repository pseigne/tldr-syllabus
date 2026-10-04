export function saveSyllabi(syllabi) {
    try {
        localStorage.setItem('syllabus:allSyllabi', JSON.stringify(syllabi));
    } catch {
        // Keep the analysis durable when original PDFs exceed browser storage capacity.
        const courses = syllabi.map(syllabus => { const course = { ...syllabus }; delete course.uploaded_pdf_data_url; return course; });
        localStorage.setItem('syllabus:allSyllabi', JSON.stringify(courses));
    }
}
