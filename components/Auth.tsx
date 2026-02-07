import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import styles from './Auth.module.css';

export const Auth = () => {
    const [loading, setLoading] = useState(false);
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        if (isSignUp) {
            const { error, data } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: window.location.origin,
                }
            });
            if (error) {
                alert(error.message);
            } else if (data.user && data.user.identities && data.user.identities.length === 0) {
                alert('This email is already registered. Please login directly.');
            } else {
                alert('Registration successful! Please check your email to confirm your account.');
                setIsSignUp(false); // Switch to login view
            }
        } else {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password
            });
            if (error) {
                alert(error.message);
            }
            // Success is handled by useAuth listener
        }
        setLoading(false);
    };

    return (
        <div className={styles.container}>
            <div className={styles.card}>
                <h1 className={styles.title}>
                    {isSignUp ? 'Create Account' : 'Welcome Back'}
                </h1>
                <form onSubmit={handleAuth} className={styles.form}>
                    <div className={styles.inputGroup}>
                        <label className={styles.label}>Email</label>
                        <input
                            className={styles.input}
                            type="email"
                            placeholder="email@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <div className={styles.inputGroup}>
                        <label className={styles.label}>Password</label>
                        <input
                            className={styles.input}
                            type="password"
                            placeholder="********"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            minLength={6}
                        />
                    </div>

                    <button className={styles.button} disabled={loading}>
                        {loading
                            ? 'Processing...'
                            : (isSignUp ? 'Sign Up' : 'Login')
                        }
                    </button>

                    <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsSignUp(!isSignUp)}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--primary)',
                                cursor: 'pointer',
                                fontWeight: 500,
                                fontSize: '0.9rem',
                                padding: 0
                            }}
                        >
                            {isSignUp ? 'Login' : 'Sign Up'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
