export function saveSyllabi(syllabi) {
    const courses = syllabi.map((syllabus) => {
        const course = { ...syllabus };
        delete course.uploaded_pdf_data_url;
        return course;
    });
    localStorage.setItem('syllabus:allSyllabi', JSON.stringify(courses));
}
