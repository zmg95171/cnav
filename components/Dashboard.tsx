import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, Category, Link } from '../lib/db';
import { syncPush, syncPull } from '../lib/sync';
import { supabase } from '../lib/supabase';
import { Plus, Trash2, Edit2, ExternalLink, LogOut, RefreshCcw } from 'lucide-react';
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors, closestCenter } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableCategory } from './SortableComponents';
import styles from './Dashboard.module.css';
import { defaultData } from '../lib/defaultData';

export const Dashboard = ({ userId }: { userId: string }) => {
    const [isSyncing, setIsSyncing] = useState(false);

    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const categories = useLiveQuery(() =>
        db.categories.toArray().then(rows =>
            rows.filter(r => r.sync_status !== 'deleted').sort((a, b) => a.order - b.order)
        )
    );

    const links = useLiveQuery(() =>
        db.links.toArray().then(rows =>
            rows.filter(r => r.sync_status !== 'deleted').sort((a, b) => a.order - b.order)
        )
    );

    const handleSync = async () => {
        setIsSyncing(true);
        try {
            await syncPush();
            await syncPull(userId);
        } finally {
            setIsSyncing(false);
        }
    };

    const seededRef = React.useRef(false);

    const seedData = async () => {
        if (seededRef.current) return;

        await db.transaction('rw', db.categories, db.links, async () => {
            const count = await db.categories.count();
            if (count > 0) return;

            console.log("Seeding default data...");
            const now = new Date().toISOString();

            // Seed Categories
            const categoryMap = new Map<string, string>(); // Old ID -> New UUID

            let orderCounter = 0;
            for (const oldCatId of defaultData.categoryOrder) {
                const catName = (defaultData.categoryNames as any)[oldCatId] || oldCatId;
                const newCatId = crypto.randomUUID();
                categoryMap.set(oldCatId, newCatId);

                await db.categories.add({
                    id: newCatId,
                    user_id: userId,
                    name: catName,
                    order: orderCounter++,
                    updated_at: now,
                    sync_status: 'created'
                });
            }

            // Seed Links
            for (const [catId, siteList] of Object.entries(defaultData.sites)) {
                if (Array.isArray(siteList)) {
                    const newCatId = categoryMap.get(catId);
                    if (!newCatId) continue;

                    let linkOrder = 0;
                    for (const site of siteList) {
                        await db.links.add({
                            id: crypto.randomUUID(),
                            category_id: newCatId,
                            title: site.title,
                            url: site.url,
                            icon_data: site.favicon,
                            order: linkOrder++,
                            updated_at: now,
                            sync_status: 'created'
                        });
                    }
                }
            }
            console.log("Seeding complete.");
            seededRef.current = true;
        });
    }

    useEffect(() => {
        const init = async () => {
            // 1. First Sync to get remote data
            await handleSync();

            // 2. Then check and Seed if still empty
            await seedData();
        };

        if (!seededRef.current) {
            init();
        }

        const interval = setInterval(handleSync, 60000);
        return () => clearInterval(interval);
    }, [userId]);

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !categories || !links) return;

        // Category Sorting
        if (active.data.current?.type === 'category' && over.data.current?.type === 'category') {
            const oldIndex = categories.findIndex(c => c.id === active.id);
            const newIndex = categories.findIndex(c => c.id === over.id);
            if (oldIndex !== -1 && newIndex !== -1) {
                const newOrder = arrayMove(categories, oldIndex, newIndex);
                await Promise.all(newOrder.map((cat, index) => {
                    if (cat.order !== index) {
                        return db.categories.update(cat.id, { order: index, sync_status: 'updated', updated_at: new Date().toISOString() });
                    }
                    return Promise.resolve();
                }));
            }
        }
        // Link Sorting (only within same category for now)
        else if (active.data.current?.type === 'link' && over.data.current?.type === 'link') {
            const activeLink = links.find(l => l.id === active.id);
            const overLink = links.find(l => l.id === over.id);

            if (activeLink && overLink && activeLink.category_id === overLink.category_id) {
                const catLinks = links.filter(l => l.category_id === activeLink.category_id).sort((a, b) => a.order - b.order);
                const oldIndex = catLinks.findIndex(l => l.id === active.id);
                const newIndex = catLinks.findIndex(l => l.id === over.id);

                if (oldIndex !== -1 && newIndex !== -1) {
                    const newOrder = arrayMove(catLinks, oldIndex, newIndex);
                    await Promise.all(newOrder.map((lnk, index) => {
                        if (lnk.order !== index) {
                            return db.links.update(lnk.id, { order: index, sync_status: 'updated', updated_at: new Date().toISOString() });
                        }
                        return Promise.resolve();
                    }));
                }
            }
        }
    };

    const handleAddCategory = async () => {
        const name = prompt("Enter category name:");
        if (!name) return;
        const newOrder = categories && categories.length > 0 ? categories[categories.length - 1].order + 1 : 0;
        await db.categories.add({
            id: crypto.randomUUID(),
            user_id: userId,
            name,
            order: newOrder,
            updated_at: new Date().toISOString(),
            sync_status: 'created'
        });
    };

    const fetchIconData = async (url: string): Promise<string> => {
        const iconUrl = `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(url)}`;
        try {
            const response = await fetch(iconUrl);
            const blob = await response.blob();
            return await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(blob);
            });
        } catch (e) {
            console.warn("Icon fetch failed", e);
            return '';
        }
    };

    const handleAddLink = async (categoryId: string) => {
        const url = prompt("Enter URL:");
        if (!url) return;
        const title = prompt("Enter Title:") || url;

        const iconData = await fetchIconData(url);

        const catLinks = links?.filter(l => l.category_id === categoryId) || [];
        const newOrder = catLinks.length > 0 ? catLinks[catLinks.length - 1].order + 1 : 0;

        await db.links.add({
            id: crypto.randomUUID(),
            category_id: categoryId,
            title,
            url,
            icon_data: iconData,
            order: newOrder,
            updated_at: new Date().toISOString(),
            sync_status: 'created'
        });
    };

    const handleEditLink = async (link: Link) => {
        const newTitle = prompt("Edit Title:", link.title);
        if (newTitle === null) return;

        const newUrl = prompt("Edit URL:", link.url);
        if (newUrl === null) return;

        let iconData = link.icon_data;
        if (newUrl !== link.url && confirm("Refresh icon from new URL?")) {
            iconData = await fetchIconData(newUrl);
        } else if (!iconData && confirm("Icon is missing. Try to fetch?")) {
            iconData = await fetchIconData(newUrl || link.url);
        }

        await db.links.update(link.id, {
            title: newTitle,
            url: newUrl,
            icon_data: iconData,
            updated_at: new Date().toISOString(),
            sync_status: 'updated'
        });
    };

    const handleDeleteCategory = async (id: string) => {
        if (!confirm("Delete category?")) return;
        await db.categories.update(id, { sync_status: 'deleted' });
        const catLinks = links?.filter(l => l.category_id === id) || [];
        for (const l of catLinks) await db.links.update(l.id, { sync_status: 'deleted' });
    };

    const handleDeleteLink = async (id: string) => {
        if (!confirm("Delete link?")) return;
        await db.links.update(id, { sync_status: 'deleted' });
    };

    if (!categories || !links) return <div className={styles.loading}>Loading...</div>;

    return (
        <div className={styles.dashboard}>
            <header className={styles.header}>
                <div className={styles.logo}>
                    <span className={styles.logoIcon}>☁️</span>
                    <h1>CloudNav</h1>
                </div>
                <div className={styles.actions}>
                    <button onClick={handleSync} className={styles.iconBtn} title="Sync">
                        <RefreshCcw size={20} className={isSyncing ? styles.spin : ''} />
                    </button>
                    <button onClick={() => supabase.auth.signOut()} className={styles.iconBtn} title="Logout">
                        <LogOut size={20} />
                    </button>
                </div>
            </header>

            <main className={styles.main}>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={categories.map(c => c.id)} strategy={verticalListSortingStrategy}>
                        {categories.map(cat => (
                            <SortableCategory
                                key={cat.id}
                                category={cat}
                                links={links.filter(l => l.category_id === cat.id).sort((a, b) => a.order - b.order)}
                                onDeleteCategory={handleDeleteCategory}
                                onAddLink={handleAddLink}
                                onDeleteLink={handleDeleteLink}
                                onEditLink={handleEditLink}
                            />
                        ))}
                    </SortableContext>
                </DndContext>

                <button className={styles.addCategoryBtn} onClick={handleAddCategory}>
                    <Plus size={24} />
                    <span>New Category</span>
                </button>
            </main>
        </div>
    );
};
