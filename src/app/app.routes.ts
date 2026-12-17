import { Routes } from '@angular/router';
import { PageSeo } from 'ngx-seo-utils';

const homeSeo: PageSeo = { title: 'Home', description: 'Slots, SEO and analytics playground' };
const modalSeo: PageSeo = { title: 'Modal', description: 'Modal playground' };

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./home/home.component').then((module) => module.HomeComponent),
    data: { seo: homeSeo },
  },
  {
    path: 'modal',
    loadComponent: () => import('./modal-demo/modal-demo.component').then((module) => module.ModalDemoComponent),
    data: { seo: modalSeo },
  },
  { path: '**', redirectTo: '' },
];
