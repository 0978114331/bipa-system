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
    const { signInWithGoogleIdToken } = useAuth();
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
        <div className="flex-1 flex items-center justify-center min-h-[44px] relative">
            <div
                ref={btnContainerRef}
                className="flex items-center justify-center overflow-hidden rounded-full"
            />

            {!gsiReady && (
                <Button
                    className="w-full bg-white/10 hover:bg-white/20 border border-white/25 text-white h-11 text-xs sm:text-sm font-bold rounded-xl backdrop-blur-md transition-all"
                    disabled={disabled}
                    onClick={() =>
                        onError?.(
                            clientId
                                ? 'កំពុងភ្ជាប់ Google Sign-In... សូមរង់ចាំបន្តិច ឬ Refresh ទំព័រ។'
                                : 'រកមិនឃើញ VITE_GOOGLE_CLIENT_ID ទេ! សូម Restart npm run dev ឬដាក់ក្នុង Vercel។'
                        )
                    }
                    type="button"
                    variant="outline"
                >
                    Google
                </Button>
            )}
        </div>
    );
}