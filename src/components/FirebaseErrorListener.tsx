'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

/**
 * Specialized listener that captures FirestorePermissionErrors
 * and surfaces them via the Toast system for developer debugging.
 */
export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      // In a production app, we might log this to a service.
      // In this prototype, we surface it clearly for the agentive loop.
      toast({
        variant: 'destructive',
        title: 'Security Rule Denied',
        description: `Operation "${error.context.operation}" at path "${error.context.path}" was blocked by Firestore Security Rules.`,
      });

      // We re-throw for the Next.js error boundary to catch in development
      if (process.env.NODE_ENV === 'development') {
        console.error('Contextual Security Rule Error:', error.context);
      }
    };

    errorEmitter.on('permission-error', handleError);
    return () => errorEmitter.off('permission-error', handleError);
  }, [toast]);

  return null;
}
