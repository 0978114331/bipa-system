import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (config: {
                        client_id: string;
                        nonce?: string;
                        callback: (response: { credential?: string }) => void;
                    }) => void;
                    renderButton: (
                        parent: HTMLElement,
                        options: Record<string, string | number>
                    ) => void;
                };
            };
        };
    }
}

async function generateNonce(): Promise<[string, string]> {
    const randomBytes = new Uint8Array(16);
    crypto.getRandomValues(randomBytes);
    const rawNonce = btoa(String.fromCharCode(...randomBytes));
    const encoded = new TextEncoder().encode(rawNonce);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const hashedNonce = Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    return [rawNonce, hashedNonce];
}

export function GoogleSignInButton({
    redirectTo = '/dashboard',
    disabled = false,
    onError,
}: {
    redirectTo?: string;
    disabled?: boolean;
    onError?: (msg: string) => void;
}) {
    const { signInWithGoogleIdToken, signInWithGoogle } = useAuth();
    const navigate = useNavigate();
    const btnContainerRef = useRef<HTMLDivElement>(null);
    const [gsiReady, setGsiReady] = useState(false);

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

    useEffect(() => {
        if (!clientId) return;

        let cancelled = false;
        let timer: number | undefined;

        const initGoogleButton = async () => {
            if (!window.google?.accounts?.id || !btnContainerRef.current) {
                timer = window.setTimeout(initGoogleButton, 250);
                return;
            }

            const [rawNonce, hashedNonce] = await generateNonce();
            if (cancelled || !btnContainerRef.current) return;

            window.google.accounts.id.initialize({
                client_id: clientId,
                nonce: hashedNonce,
                callback: async (response) => {
                    if (!response.credential) {
                        onError?.('មិនអាចទទួលបានសិទ្ធិពី Google បានទេ។');
                        return;
                    }
                    const { error } = await signInWithGoogleIdToken(response.credential, rawNonce);
                    if (error) {
                        onError?.(error);
                    } else {
                        navigate(redirectTo);
                    }
                },
            });

            btnContainerRef.current.innerHTML = '';
            window.google.accounts.id.renderButton(btnContainerRef.current, {
                type: 'standard',
                theme: 'filled_black',
                size: 'large',
                text: 'continue_with',
                shape: 'pill',
                width: 170,
            });

            setGsiReady(true);
        };

        initGoogleButton();

        return () => {
            cancelled = true;
            if (timer) window.clearTimeout(timer);
        };
    }, [clientId, navigate, onError, redirectTo, signInWithGoogleIdToken]);

    return (
        <div className="flex-1 flex items-center justify-center">
            {clientId && (
                <div
                    ref={btnContainerRef}
                    className={gsiReady ? 'flex items-center justify-center overflow-hidden rounded-xl' : 'hidden'}
                />
            )}

            {/* ប៊ូតុងបម្រុង ប្រសិនបើមិនទាន់ដាក់ VITE_GOOGLE_CLIENT_ID ឬអ៊ីនធឺណិតយឺត */}
            {!gsiReady && (
                <Button
                    className="w-full bg-white/10 hover:bg-white/20 border border-white/25 text-white h-11 text-xs sm:text-sm font-bold rounded-xl backdrop-blur-md transition-all active:scale-95"
                    disabled={disabled}
                    onClick={signInWithGoogle}
                    type="button"
                    variant="outline"
                >
                    <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    Google
                </Button>
            )}
        </div>
    );
}