let syllabusData;

fetch('./output.json')
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        return response.json();
    })
    .then(jsonData => {
        syllabusData = jsonData;
        displayData(jsonData);
    })
    .catch(error => console.error('Error fetching JSON:', error));


function displayData(jsonData) {

    // Class name
    const classNameElement = document.getElementById("className");
    const className = jsonData.course;
    classNameElement.innerHTML = className;

    // Professors
    const professors = jsonData.professors;
    const professorContainer = document.getElementById("professors");

    let professorHTML = ``;
    for (let professor of professors) {
        professorHTML += `                
        <div class="teacher-info">
            <p>${professor.name}</p>
                <p><a href="https://www.ratemyprofessors.com" target="_blank">See Rate My Prof (TODO)</a></p>
                <p>contact: ${professor.email}</p>
                <p>Office: ${professor.office}</p>
                <p>Office Hours: ${professor.officeHours}</p>
            </div>
        `
    }
    professorContainer.innerHTML = professorHTML;

    // TAs Modal
    const tasModal = document.getElementById("tasModal");
    if (tasModal && jsonData.TAs) {
        let tasHTML = '<h2>Teaching Assistants</h2>';
        for (let ta of jsonData.TAs) {
            tasHTML += `<p><strong>${ta.Name}</strong> - ${ta.Email}</p>`;
        }
        tasModal.querySelector('.modal-content').innerHTML = '<span class="close" onclick="closeTAsModal()">&times;</span>' + tasHTML;
    }

    // Class Time
    const classTimeContainer = document.getElementById("classTime");
    if (classTimeContainer && jsonData.classTime) {
        let classTimeHTML = '';
        jsonData.classTime.forEach((section, index) => {
            classTimeHTML += `<div class="schedule-layout" style="margin-bottom: 10px;">
                <span>Lecture ${index + 1}:</span>
                <div class="time-table">`;
            
            section.lecture.forEach(time => {
                const [timeStr, day] = time.split('/');
                const dayMap = {'Tu': 'Tuesday', 'Th': 'Thursday', 'Mon': 'Monday', 'Wed': 'Wednesday', 'Fri': 'Friday'};
                classTimeHTML += `<span>${dayMap[day] || day}</span> <span>${timeStr}</span>`;
            });
            
            classTimeHTML += `</div></div>`;
        });
        classTimeHTML += '<button class="drawn-btn btn-float-right" onclick="alert(\'Calendar integration coming soon!\')">Add to calendar</button>';
        classTimeContainer.innerHTML = classTimeHTML;
    }

    // Important Dates
    const importantDatesContainer = document.getElementById("importantDates");
    if (importantDatesContainer && jsonData.importantDates) {
        let datesHTML = '';
        for (let [event, date] of Object.entries(jsonData.importantDates)) {
            datesHTML += `<div class="date-item">
                <span>${event}: ${date}</span>
                <button class="drawn-btn" onclick="alert('Added to calendar!')">Add</button>
            </div>`;
        }
        importantDatesContainer.innerHTML = datesHTML;
    }

    // Grade Makeup
    const gradeMakeupContainer = document.getElementById("gradeMakeup");
    if (gradeMakeupContainer && jsonData.gradeMakeup) {
        let gradeHTML = '';
        for (let [component, percentage] of Object.entries(jsonData.gradeMakeup)) {
            gradeHTML += `<div class="grade-item">
                <span>${component}:</span>
                <span>${percentage}</span>
            </div>`;
        }
        gradeMakeupContainer.innerHTML = gradeHTML;
    }

    // Grade Cutoffs
    const gradeCutoffsContainer = document.getElementById("gradeCutoffs");
    if (gradeCutoffsContainer && jsonData.gradeCutoffs) {
        let cutoffsHTML = '';
        for (let [grade, range] of Object.entries(jsonData.gradeCutoffs)) {
            cutoffsHTML += `<div class="grade-item">
                <span>${grade}:</span>
                <span>${range}</span>
            </div>`;
        }
        gradeCutoffsContainer.innerHTML = cutoffsHTML;
    }

    // Weekly Schedule
    const weeklyScheduleContainer = document.getElementById("weeklySchedule");
    if (weeklyScheduleContainer && jsonData.expectedWeeklySchedule) {
        const dayMap = {mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday'};
        let scheduleHTML = `<thead><tr>`;
        
        for (let day of ['mon', 'tue', 'wed', 'thu', 'fri']) {
            scheduleHTML += `<th>${dayMap[day]}</th>`;
        }
        scheduleHTML += `</tr></thead><tbody><tr>`;
        
        for (let day of ['mon', 'tue', 'wed', 'thu', 'fri']) {
            const activities = jsonData.expectedWeeklySchedule[day] || [];
            scheduleHTML += `<td>${activities.length > 0 ? activities.join('<br>') : '-'}</td>`;
        }
        
        scheduleHTML += `</tr></tbody>`;
        weeklyScheduleContainer.innerHTML = scheduleHTML;
    }
}