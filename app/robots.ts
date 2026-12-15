import type { MetadataRoute } from 'next';
import {site} from '../lib/shop-seo';
export default function robots():MetadataRoute.Robots{
 return {rules:{userAgent:'*',allow:'/',disallow:['/api/admin/','/reading-tools/','/api/checkout/']},sitemap:site+'/sitemap.xml'};
}
