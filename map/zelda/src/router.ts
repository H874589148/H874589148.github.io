import { createRouter, createWebHashHistory } from 'vue-router';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'map', component: () => import('./pages/MapPage.vue') },
    { path: '/characters', name: 'characters', component: () => import('./pages/CharactersPage.vue') },
    { path: '/compendium', name: 'compendium', component: () => import('./pages/CompendiumPage.vue') },
    { path: '/sources', name: 'sources', component: () => import('./pages/SourcesPage.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
