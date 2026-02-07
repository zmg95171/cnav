import React from 'react';
import { useAuth } from './hooks/useAuth';
import { Auth } from './components/Auth';
import { Dashboard } from './components/Dashboard';

export const App = () => {
    const { session, loading } = useAuth();

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                color: '#5f6368'
            }}>
                Loading CloudNav...
            </div>
        );
    }

    if (!session) {
        return <Auth />;
    }

    return <Dashboard userId={session.user.id} />;
};
