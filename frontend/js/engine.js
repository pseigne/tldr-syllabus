async function uploadFile() {
    const input = document.getElementById('syllabus-upload');
    const file = input.files[0];

    if (!file) {
        alert('Please select a file');
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {

        const response = await fetch('https://tldr-syllabus-backend.onrender.com/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();
        console.log('Analysis result:', result);

        displayData(result);


    } catch (error) {
        console.error('Upload error:', error);
    }
}

// Load test data for development
async function loadTestData() {
    try {
        const response = await fetch('tests/571output.json');
        const result = await response.json();
        console.log('Test data loaded:', result);
        
        displayData(result);
        
    } catch (error) {
        console.error('Error loading test data:', error);
        alert('Error loading test data. Make sure 571output.json exists in the tests folder.');
    }
}