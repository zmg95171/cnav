import Dexie, { Table } from 'dexie';

export type SyncStatus = 'synced' | 'created' | 'updated' | 'deleted';

export interface Category {
    id: string; // UUID
    user_id: string;
    name: string;
    order: number;
    updated_at: string; // ISO String
    sync_status: SyncStatus;
}

export interface Link {
    id: string; // UUID
    category_id: string;
    title: string;
    url: string;
    icon_data?: string;
    order: number;
    updated_at: string; // ISO String
    sync_status: SyncStatus;
}

export class CloudNavDB extends Dexie {
    categories!: Table<Category>;
    links!: Table<Link>;

    constructor() {
        super('CloudNavDB');
        this.version(1).stores({
            categories: 'id, user_id, order, updated_at, sync_status',
            links: 'id, category_id, order, updated_at, sync_status'
        });
    }
}

export const db = new CloudNavDB();
