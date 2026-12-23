export interface Workspace {
    id: string;
    name: string;
    activeTab: string;
    panelSizes: {
        left: number;
        intelligence: number;
        centerVertical: number;
    };
    layouts?: any; // For react-grid-layout
    layoutVersion?: string; // Version tracking for layout updates
    themeId?: string; // For Theme Customization
    lastModified: string;
}

const STORAGE_KEY = 'quantvity_workspaces';
const ACTIVE_WORKSPACE_KEY = 'quantvity_active_workspace';
const LAYOUT_VERSION = 'v3'; // Incremented to fix overlapping widgets

const DEFAULT_LAYOUTS = {
    lg: [
        // Fixed layout v3 - properly aligned 12-column grid with no overlaps
        { i: 'watchlist', x: 0, y: 0, w: 2, h: 12, minW: 2, minH: 6 },      // Left sidebar
        { i: 'chart', x: 2, y: 0, w: 6, h: 8, minW: 4, minH: 5 },           // Main chart
        { i: 'analysis', x: 8, y: 0, w: 4, h: 6, minW: 3, minH: 4 },        // Right panel top
        { i: 'intelligence', x: 8, y: 6, w: 4, h: 6, minW: 3, minH: 4 },    // Right panel bottom
        { i: 'news', x: 2, y: 8, w: 3, h: 4, minW: 2, minH: 3 },            // Bottom left
        { i: 'crypto', x: 5, y: 8, w: 3, h: 4, minW: 2, minH: 3 }           // Bottom right
    ],
    md: [
        { i: 'watchlist', x: 0, y: 0, w: 2, h: 12, minW: 2, minH: 6 },
        { i: 'chart', x: 2, y: 0, w: 5, h: 7, minW: 4, minH: 5 },
        { i: 'analysis', x: 7, y: 0, w: 3, h: 6, minW: 2, minH: 4 },
        { i: 'intelligence', x: 7, y: 6, w: 3, h: 6, minW: 2, minH: 4 },
        { i: 'news', x: 2, y: 7, w: 2, h: 5, minW: 2, minH: 3 },
        { i: 'crypto', x: 4, y: 7, w: 3, h: 5, minW: 2, minH: 3 }
    ],
    sm: [
        { i: 'watchlist', x: 0, y: 0, w: 6, h: 5, minW: 3, minH: 4 },
        { i: 'chart', x: 0, y: 5, w: 6, h: 7, minW: 4, minH: 5 },
        { i: 'analysis', x: 0, y: 12, w: 3, h: 5, minW: 2, minH: 4 },
        { i: 'intelligence', x: 3, y: 12, w: 3, h: 5, minW: 2, minH: 4 },
        { i: 'news', x: 0, y: 17, w: 3, h: 4, minW: 2, minH: 3 },
        { i: 'crypto', x: 3, y: 17, w: 3, h: 4, minW: 2, minH: 3 }
    ]
};

const DEFAULT_WORKSPACE: Workspace = {
    id: 'default',
    name: 'Default Workspace',
    activeTab: 'dashboard',
    panelSizes: {
        left: 18,
        intelligence: 20,
        centerVertical: 65
    },
    layouts: DEFAULT_LAYOUTS,
    themeId: 'classic-dark',
    lastModified: new Date().toISOString()
};

export class WorkspaceService {
    private static layoutUpgradeComplete = false; // Prevent infinite loop

    static getWorkspaces(): Workspace[] {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [DEFAULT_WORKSPACE];
        try {
            return JSON.parse(stored);
        } catch (e) {
            return [DEFAULT_WORKSPACE];
        }
    }

    static getActiveWorkspace(): Workspace {
        const id = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
        const workspaces = this.getWorkspaces();
        let workspace = workspaces.find(w => w.id === id) || workspaces[0];

        // Check if layouts need to be refreshed (old version or missing)
        // Only run ONCE per session to prevent infinite render loops
        if (!this.layoutUpgradeComplete && (!workspace.layoutVersion || workspace.layoutVersion !== LAYOUT_VERSION)) {
            this.layoutUpgradeComplete = true;
            console.log('[WorkspaceService] Upgrading layouts to version', LAYOUT_VERSION);
            workspace = {
                ...workspace,
                layouts: DEFAULT_LAYOUTS,
                layoutVersion: LAYOUT_VERSION,
                lastModified: new Date().toISOString()
            };
            // Persist directly to localStorage (avoid calling updateActiveWorkspace to prevent loop)
            const updatedWorkspaces = workspaces.map(w => w.id === workspace.id ? workspace : w);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedWorkspaces));
        }

        return workspace;
    }

    static saveWorkspace(workspace: Partial<Workspace> & { name: string }): Workspace {
        const workspaces = this.getWorkspaces();
        const existingIndex = workspaces.findIndex(w => w.name.toLowerCase() === workspace.name.toLowerCase());

        const newWorkspace: Workspace = {
            id: workspace.id || `ws_${Date.now()}`,
            name: workspace.name,
            activeTab: workspace.activeTab || 'dashboard',
            panelSizes: workspace.panelSizes || DEFAULT_WORKSPACE.panelSizes,
            layouts: workspace.layouts || DEFAULT_WORKSPACE.layouts,
            themeId: workspace.themeId || DEFAULT_WORKSPACE.themeId,
            lastModified: new Date().toISOString()
        };

        if (existingIndex >= 0) {
            workspaces[existingIndex] = newWorkspace;
        } else {
            workspaces.push(newWorkspace);
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaces));
        localStorage.setItem(ACTIVE_WORKSPACE_KEY, newWorkspace.id);
        return newWorkspace;
    }

    static updateActiveWorkspace(updates: Partial<Omit<Workspace, 'id' | 'name'>>) {
        const active = this.getActiveWorkspace();
        const workspaces = this.getWorkspaces();
        const index = workspaces.findIndex(w => w.id === active.id);

        if (index >= 0) {
            workspaces[index] = { ...workspaces[index], ...updates, lastModified: new Date().toISOString() };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaces));
        }
    }

    static deleteWorkspace(id: string) {
        if (id === 'default') return;
        const workspaces = this.getWorkspaces().filter(w => w.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaces));
        if (localStorage.getItem(ACTIVE_WORKSPACE_KEY) === id) {
            localStorage.setItem(ACTIVE_WORKSPACE_KEY, 'default');
        }
    }

    static setActiveWorkspace(id: string) {
        localStorage.setItem(ACTIVE_WORKSPACE_KEY, id);
    }
}
