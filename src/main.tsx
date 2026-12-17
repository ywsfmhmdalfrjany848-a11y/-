import {createRoot} from 'react-dom/client';
import {Capacitor} from '@capacitor/core';
import {registerSW} from 'virtual:pwa-register';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import App from './App.tsx';
import './index.css';
import {installCapacitorFetchBridge} from './utils/capacitorFetchBridge';

installCapacitorFetchBridge();

if (!Capacitor.isNativePlatform()) {
  registerSW({immediate: true});
}

createRoot(document.getElementById('root')!).render(<App />);
