import { db, Category, Link } from './db';
import { supabase } from './supabase';

export async function syncPush() {
    if (!navigator.onLine) return;

    // --- Categories ---
    const pendingCategories = await db.categories.where('sync_status').notEqual('synced').toArray();

    for (const cat of pendingCategories) {
        if (cat.sync_status === 'deleted') {
            const { error } = await supabase.from('categories').delete().eq('id', cat.id);
            if (!error) {
                // Really delete from local db
                await db.categories.delete(cat.id);
            }
        } else {
            // created or updated
            // We send cleaner object to Supabase (without sync_status)
            const payload = {
                id: cat.id,
                user_id: cat.user_id,
                name: cat.name,
                order: cat.order,
                updated_at: cat.updated_at
            };

            const { error } = await supabase.from('categories').upsert(payload);
            if (!error) {
                await db.categories.update(cat.id, { sync_status: 'synced' });
            } else {
                console.error('Error syncing category:', error);
            }
        }
    }

    // --- Links ---
    const pendingLinks = await db.links.where('sync_status').notEqual('synced').toArray();

    for (const link of pendingLinks) {
        if (link.sync_status === 'deleted') {
            const { error } = await supabase.from('links').delete().eq('id', link.id);
            if (!error) {
                await db.links.delete(link.id);
            }
        } else {
            const payload = {
                id: link.id,
                category_id: link.category_id,
                title: link.title,
                url: link.url,
                icon_data: link.icon_data,
                order: link.order,
                updated_at: link.updated_at
            };

            const { error } = await supabase.from('links').upsert(payload);
            if (!error) {
                await db.links.update(link.id, { sync_status: 'synced' });
            } else {
                console.error('Error syncing link:', error);
            }
        }
    }
}

export async function syncPull(userId: string) {
    if (!navigator.onLine) return;

    // Categories
    const { data: remoteCategories, error: catError } = await supabase
        .from('categories')
        .select('*')
        .eq('user_id', userId);

    if (!catError && remoteCategories) {
        for (const remote of remoteCategories) {
            const local = await db.categories.get(remote.id);
            if (!local) {
                // New from remote
                await db.categories.put({ ...remote, sync_status: 'synced' });
            } else if (local.sync_status === 'synced' && new Date(remote.updated_at) > new Date(local.updated_at)) {
                // Remote is newer and local is clean
                await db.categories.put({ ...remote, sync_status: 'synced' });
            }
            // If local is dirty (created/updated), we have a conflict. 
            // Strategy: "Last Write Wins" locally or "Server Wins". 
            // For simplicity here: Local wins if dirty, else Server wins.
        }
    }

    // Links
    // Note: In a real app we might filter by categories or perform smarter sync.
    // Fetching all links for the user (via join or if we add user_id to links table).
    // The Schema in MD doesn't have user_id in links, but it has category_id.
    // We should fetching links where category.user_id = userId.
    // Or just fetching all links if RLS allows it.

    // Actually, let's fetch links for known categories to be safe, or assume RLS handles it.
    const { data: remoteLinks, error: linkError } = await supabase
        .from('links')
        .select('*');

    // Note: This relies on Supabase RLS policies to return only the user's links.
    if (!linkError && remoteLinks) {
        for (const remote of remoteLinks) {
            const local = await db.links.get(remote.id);
            if (!local) {
                await db.links.put({ ...remote, sync_status: 'synced' });
            } else if (local.sync_status === 'synced' && new Date(remote.updated_at) > new Date(local.updated_at)) {
                await db.links.put({ ...remote, sync_status: 'synced' });
            }
        }
    }
}
