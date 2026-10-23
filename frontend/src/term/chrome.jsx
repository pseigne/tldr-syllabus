/* eslint react-refresh/only-export-components: off -- This module exports a provider and its hook. */
import { createContext, useContext } from 'react';

const ChromeContext = createContext(null);

export function ChromeProvider({ value, children }) {
    return <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>;
}

export function useChrome() {
    return useContext(ChromeContext);
}
