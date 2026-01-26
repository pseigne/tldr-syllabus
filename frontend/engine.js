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


    displayClassName(jsonData);
    // Class name


    displayTeachers(jsonData);

    // Class Time

    displayClassTime(jsonData);

    // Important Dates
    displayImportantDates(jsonData);

    // Grade Makeup

    displayGradeMakeUp(jsonData);



    // Weekly Schedule
    displayWeeklySchedule(jsonData);
}


function displayTeachers(jsonData) {
    // Professors
    const professors = jsonData.professors;
    const professorContainer = document.getElementById("professors");

    // Clear existing content
    professorContainer.innerHTML = '';

    let professorNumber = 0;
    
    for (let professor of professors) {
        professorNumber++;
        // Create teacher-info container
        const teacherInfoDiv = document.createElement('div');
        if (professorNumber > 1) {
            teacherInfoDiv.setAttribute('style', 'border-top: 1px solid black;')
        }
        teacherInfoDiv.className = 'teacher-info';
        
        // Create name paragraph with bold and link
        const namePara = document.createElement('p');
        const nameStrong = document.createElement('b');
        nameStrong.textContent = professor.name;
        namePara.appendChild(nameStrong);
        
        const rmpLink = document.createElement('a');
        // TODO
        rmpLink.href = 'https://www.ratemyprofessors.com';
        rmpLink.target = '_blank';
        rmpLink.textContent = ' See Rate My Prof (TODO)';
        namePara.appendChild(rmpLink);
        
        // Create contact paragraph
        const contactPara = document.createElement('p');
        contactPara.textContent = `contact: ${professor.email}`;
        
        // Create office paragraph
        const officePara = document.createElement('p');
        officePara.textContent = `Office: ${professor.office || 'N/A'}`;
        
        // Create office hours paragraph
        const officeHoursPara = document.createElement('p');
        officeHoursPara.textContent = `Office Hours: ${professor.officeHours || 'N/A'}`;
        
        // Append all elements to teacher-info div
        teacherInfoDiv.appendChild(namePara);
        teacherInfoDiv.appendChild(contactPara);
        teacherInfoDiv.appendChild(officePara);
        teacherInfoDiv.appendChild(officeHoursPara);
        
        // Append to container
        professorContainer.appendChild(teacherInfoDiv);
    }

    if (professorNumber > 1) {
        document.getElementById("teacher-title").innerHTML = "Teachers"
    }

    // TAs Modal
    const tasModal = document.getElementById("tasModal");
    if (tasModal && jsonData.TAs) {
        let tasHTML = '<h2>Teaching Assistants</h2>';
        for (let ta of jsonData.TAs) {
            tasHTML += `<p><strong>${ta.Name}</strong> - ${ta.Email}</p>`;
        }
        tasModal.querySelector('.modal-content').innerHTML = '<span class="close" onclick="closeTAsModal()">&times;</span>' + tasHTML;
    }
}

function displayClassName(jsonData) {
    const classNameElement = document.getElementById("className");
    const className = jsonData.course;
    classNameElement.innerHTML = className;
}

function displayClassTime(jsonData) {
    const classTimeContainer = document.getElementById("classTime");
    if (!classTimeContainer || !jsonData.classTime) return;
    
    // Clear existing content
    classTimeContainer.innerHTML = '';
    
    // Parse day abbreviations
    const dayMap = { 
        'Tu': 'Tuesday', 
        'Th': 'Thursday', 
        'Mon': 'Monday', 
        'Wed': 'Wednesday', 
        'Fri': 'Friday',
        'M': 'Monday',
        'T': 'Tuesday',
        'W': 'Wednesday',
        'R': 'Thursday',
        'F': 'Friday'
    };
    
    // Create schedule layouts for each class time
    jsonData.classTime.forEach((section, index) => {
        // Create schedule-layout div
        const scheduleLayout = document.createElement('div');
        scheduleLayout.className = 'schedule-layout';
        scheduleLayout.style.marginBottom = '10px';
        
        // Create type label span
        const typeLabel = document.createElement('span');
        typeLabel.textContent = `${section.type} ${index + 1}:`;
        scheduleLayout.appendChild(typeLabel);
        
        // Create time-table div
        const timeTable = document.createElement('div');
        timeTable.className = 'time-table';
        
        // Process each time entry
        section.times.forEach(timeStr => {
            // Parse format like "Tu 8:00 am – 9:15 am"
            const parts = timeStr.split(' ');
            const day = parts[0];
            const time = parts.slice(1).join(' ');
            
            // Create day span
            const daySpan = document.createElement('span');
            daySpan.textContent = dayMap[day] || day;
            timeTable.appendChild(daySpan);
            
            // Create time span
            const timeSpan = document.createElement('span');
            timeSpan.textContent = time;
            timeTable.appendChild(timeSpan);
        });
        
        scheduleLayout.appendChild(timeTable);
        classTimeContainer.appendChild(scheduleLayout);
    });
    
    // Add calendar button
    const calendarBtn = document.createElement('button');
    calendarBtn.className = 'drawn-btn btn-float-right';
    calendarBtn.textContent = 'Add to calendar';
    calendarBtn.onclick = () => alert('Calendar integration coming soon!');
    classTimeContainer.appendChild(calendarBtn);
}

function displayImportantDates(jsonData) {
    const importantDatesContainer = document.getElementById("importantDates");
    if (!importantDatesContainer || !jsonData.importantDates) return;
    
    // Clear existing content
    importantDatesContainer.innerHTML = '';
    
    // Handle both array and object formats
    const dates = Array.isArray(jsonData.importantDates) 
        ? jsonData.importantDates 
        : Object.entries(jsonData.importantDates).map(([event, date]) => ({ event, date }));
    
    dates.forEach(item => {
        // Create date-item div
        const dateItem = document.createElement('div');
        dateItem.className = 'date-item';
        
        // Create event text span
        const eventSpan = document.createElement('span');
        eventSpan.textContent = `${item.event}: ${item.date}`;
        dateItem.appendChild(eventSpan);
        
        // Create add button
        const addBtn = document.createElement('button');
        addBtn.className = 'drawn-btn';
        addBtn.textContent = 'Add';
        addBtn.onclick = () => alert('Added to calendar!');
        dateItem.appendChild(addBtn);
        
        importantDatesContainer.appendChild(dateItem);
    });
}

function displayGradeMakeUp(jsonData) {
    const gradeMakeupContainer = document.getElementById("gradeMakeup");
    if (gradeMakeupContainer && jsonData.gradeMakeup) {
        // Clear existing content
        gradeMakeupContainer.innerHTML = '';
        
        // Handle both array and object formats
        const gradeItems = Array.isArray(jsonData.gradeMakeup)
            ? jsonData.gradeMakeup
            : Object.entries(jsonData.gradeMakeup).map(([assignment_type, percentage]) => ({ assignment_type, percentage }));
        
        gradeItems.forEach(item => {
            // Create grade-item div
            const gradeItem = document.createElement('div');
            gradeItem.className = 'grade-item';
            
            // Create component span
            const componentSpan = document.createElement('span');
            componentSpan.textContent = `${item.assignment_type}:`;
            gradeItem.appendChild(componentSpan);
            
            // Create percentage span
            const percentageSpan = document.createElement('span');
            percentageSpan.textContent = item.percentage;
            gradeItem.appendChild(percentageSpan);
            
            gradeMakeupContainer.appendChild(gradeItem);
        });
    }

    // Grade Cutoffs
    const gradeCutoffsContainer = document.getElementById("gradeCutoffs");
    if (gradeCutoffsContainer && jsonData.gradeCutoffs) {
        // Clear existing content
        gradeCutoffsContainer.innerHTML = '';
        
        // Handle both array and object formats
        const cutoffItems = Array.isArray(jsonData.gradeCutoffs)
            ? jsonData.gradeCutoffs
            : Object.entries(jsonData.gradeCutoffs).map(([grade, cutoff]) => ({ grade, cutoff }));
        
        cutoffItems.forEach(item => {
            // Create grade-item div
            const gradeItem = document.createElement('div');
            gradeItem.className = 'grade-item';
            
            // Create grade span
            const gradeSpan = document.createElement('span');
            gradeSpan.textContent = `${item.grade}:`;
            gradeItem.appendChild(gradeSpan);
            
            // Create cutoff span
            const cutoffSpan = document.createElement('span');
            cutoffSpan.textContent = item.cutoff;
            gradeItem.appendChild(cutoffSpan);
            
            gradeCutoffsContainer.appendChild(gradeItem);
        });
    }
}

function displayWeeklySchedule(jsonData) {
    const weeklyScheduleContainer = document.getElementById("weeklySchedule");
    if (!weeklyScheduleContainer || !jsonData.expectedWeeklySchedule) return;
    
    // Clear existing content
    weeklyScheduleContainer.innerHTML = '';
    
    const dayMap = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday' };
    const days = ['mon', 'tue', 'wed', 'thu', 'fri'];
    
    // Create thead
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    days.forEach(day => {
        const th = document.createElement('th');
        th.textContent = dayMap[day];
        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    weeklyScheduleContainer.appendChild(thead);
    
    // Create tbody
    const tbody = document.createElement('tbody');
    const dataRow = document.createElement('tr');
    
    days.forEach(day => {
        const td = document.createElement('td');
        const activities = jsonData.expectedWeeklySchedule[day] || [];
        
        if (activities.length > 0) {
            // Add each activity with line breaks
            activities.forEach((activity, index) => {
                if (index > 0) {
                    td.appendChild(document.createElement('br'));
                }
                td.appendChild(document.createTextNode(activity));
            });
        } else {
            td.textContent = '-';
        }
        
        dataRow.appendChild(td);
    });
    
    tbody.appendChild(dataRow);
    weeklyScheduleContainer.appendChild(tbody);
}