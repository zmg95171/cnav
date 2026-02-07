import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Category, Link } from '../lib/db';
import { Trash2, Plus, GripVertical, Edit2, Globe } from 'lucide-react';
import styles from './Dashboard.module.css';
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';

interface SortableCategoryProps {
    category: Category;
    links: Link[];
    onDeleteCategory: (id: string) => void;
    onAddLink: (categoryId: string) => void;
    onDeleteLink: (linkId: string) => void;
    onEditLink: (link: Link) => void;
}

export const SortableLink = ({ link, onDelete, onEdit }: { link: Link, onDelete: (id: string) => void, onEdit: (link: Link) => void }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: link.id,
        data: { type: 'link', link }
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 100 : 'auto',
        opacity: isDragging ? 0.5 : 1
    };

    const handleVisit = (e: React.MouseEvent) => {
        // If dragging, preventing default is handled by dnd-kit usually, but we check isDragging
        if (isDragging) {
            e.preventDefault();
            return;
        }
        // Open in new tab
        window.open(link.url, '_blank', 'noopener,noreferrer');
    }

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners} className={styles.linkItem} onClick={handleVisit} title={link.url}>
            {link.icon_data ? (
                <img src={link.icon_data} alt="" className={styles.favicon} />
            ) : (
                <div className={styles.faviconPlaceholder}>
                    <Globe size={16} />
                </div>
            )}
            <span className={styles.linkTitle}>{link.title}</span>

            <div className={styles.hoverActions}>
                <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); onEdit(link); }}
                    className={styles.editLinkIcon}
                    title="Edit"
                >
                    <Edit2 size={14} />
                </button>
                <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); onDelete(link.id); }}
                    className={styles.deleteLinkIcon}
                    title="Delete"
                >
                    <Trash2 size={14} />
                </button>
            </div>
        </div>
    );
};

export const SortableCategory = ({ category, links, onDeleteCategory, onAddLink, onDeleteLink, onEditLink }: SortableCategoryProps) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: category.id,
        data: { type: 'category', category }
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : 'auto',
        opacity: isDragging ? 0.5 : 1
    };

    return (
        <div ref={setNodeRef} style={style} className={styles.categoryCard}>
            <div className={styles.categoryHeader} {...attributes} {...listeners}>
                <div className={styles.categoryTitleRow}>
                    <GripVertical size={16} className={styles.dragHandle} />
                    <h2>{category.name}</h2>
                </div>
                <button onPointerDown={e => e.stopPropagation()} onClick={() => onDeleteCategory(category.id)} className={styles.deleteBtn}>
                    <Trash2 size={16} />
                </button>
            </div>

            <div className={styles.linksGrid} onPointerDown={e => e.stopPropagation() /* Prevent category drag when interacting with grid */}>
                <SortableContext items={links.map(l => l.id)} strategy={rectSortingStrategy}>
                    {links.map(link => (
                        <SortableLink key={link.id} link={link} onDelete={onDeleteLink} onEdit={onEditLink} />
                    ))}
                </SortableContext>
                <button className={styles.addLinkBtn} onClick={() => onAddLink(category.id)}>
                    <Plus size={20} />
                    <span>Add</span>
                </button>
            </div>
        </div>
    );
};
