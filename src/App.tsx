/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AdminLoginPage } from './components/AdminLoginPage';
import { AdminStudioPage } from './components/AdminStudioPage';
import { PlaylistDetailPage } from './components/PlaylistDetailPage';
import { PlaylistsIndexPage } from './components/PlaylistsIndexPage';
import { ProfilePage } from './components/ProfilePage';
import { ShowcasePage } from './components/ShowcasePage';
import { ToastContainer } from './components/ToastContainer';
import { SiteProvider, useSite } from './context/SiteContext';

const AppRouter: React.FC = () => {
  const { parsedRoute } = useSite();

  return (
    <>
      {parsedRoute.page === 'adminlogin' ? (
        <AdminLoginPage />
      ) : parsedRoute.page === 'admin' ? (
        <AdminStudioPage />
      ) : parsedRoute.page === 'profile' ? (
        <ProfilePage />
      ) : parsedRoute.page === 'playlists' ? (
        <PlaylistsIndexPage />
      ) : parsedRoute.page === 'playlist_detail' && parsedRoute.slug ? (
        <PlaylistDetailPage slug={parsedRoute.slug} />
      ) : (
        <ShowcasePage />
      )}
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <SiteProvider>
      <AppRouter />
    </SiteProvider>
  );
}
