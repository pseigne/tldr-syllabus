import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './navigation/Layout';
import AllSyllabiContext from './context/AllSyllabiContext';
import './App.css';
import Welcome from './Welcome';
import 'bootstrap/dist/css/bootstrap.min.css';

export default function App() {
    const [allSyllabi, setAllSyllabi] = useState(() => {
        const storedSyllabi = localStorage.getItem('syllabus:allSyllabi');
        if (storedSyllabi) {
            try {
                return JSON.parse(storedSyllabi);
            } catch (error) {
                console.error('Error parsing stored syllabi:', error);
            }
        }
        return [];
    });
    const [, setCurrentSyllabusIndex] = useState(() => Number(localStorage.getItem('syllabus:currentSyllabusIndex')) || 0);

    return (
        <AllSyllabiContext.Provider value={{ allSyllabi, setAllSyllabi, setCurrentSyllabusIndex }}>
            {allSyllabi.length > 0
                ? (
                    <Routes>
                        <Route path="/*" element={<Layout />} />
                    </Routes>
                )
                : <Welcome />}
        </AllSyllabiContext.Provider>
    );
}
