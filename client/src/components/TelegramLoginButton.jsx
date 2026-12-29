import React, { useEffect, useRef } from 'react';

export const TelegramLoginButton = ({ botUsername, onAuth }) => {
  const containerRef = useRef(null);
  const onAuthRef = useRef(onAuth);

  useEffect(() => {
    onAuthRef.current = onAuth;
  }, [onAuth]);

  useEffect(() => {
    if (!botUsername || !containerRef.current) return;
    const cbName = '__isuzugoTgAuthCb';
    window[cbName] = (user) => {
      onAuthRef.current?.(user);
    };

    const el = containerRef.current;
    el.innerHTML = '';
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', botUsername);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-request-access', 'write');
    script.setAttribute('data-onauth', `${cbName}(user)`);
    el.appendChild(script);

    return () => {
      if (el) el.innerHTML = '';
    };
  }, [botUsername]);

  if (!botUsername) return null;
  return (
    <div className="flex justify-center min-h-[42px]" ref={containerRef} />
  );
};
