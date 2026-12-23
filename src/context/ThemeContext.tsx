import React, { createContext, useContext, useEffect, useState } from 'react';
import { WorkspaceService } from '../services/workspaceService';

export type ThemeId = 'classic-dark' | 'bloomberg' | 'cyberpunk' | 'forest';

interface ThemeContextType {
    themeId: ThemeId;
    setThemeId: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const activeWorkspace = WorkspaceService.getActiveWorkspace();
    const [themeId, setThemeIdState] = useState<ThemeId>((activeWorkspace.themeId as ThemeId) || 'classic-dark');

    useEffect(() => {
        const root = window.document.documentElement;
        // Remove all possible theme classes
        root.classList.remove('theme-classic-dark', 'theme-bloomberg', 'theme-cyberpunk', 'theme-forest', 'dark', 'light');
        // Add current theme class
        root.classList.add(`theme-${themeId}`);
        // Keep 'dark' for tailwind compatibility if needed, though we'll use specific variables
        root.classList.add('dark');
    }, [themeId]);

    const setThemeId = (id: ThemeId) => {
        setThemeIdState(id);
        WorkspaceService.updateActiveWorkspace({ themeId: id });
    };

    return (
        <ThemeContext.Provider value={{ themeId, setThemeId }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}
