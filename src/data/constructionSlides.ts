import towerCraneDuskImg from '../assets/images/const_tower_crane_dusk_1798757492676.jpg';
import highwayBridgeImg from '../assets/images/const_highway_bridge_1798757492220.jpg';
import steelStructureImg from '../assets/images/const_steel_structure_1798757492783.jpg';
import glassSkyscraperImg from '../assets/images/const_glass_skyscraper_1798757492206.jpg';
import heavyExcavatorImg from '../assets/images/const_heavy_excavator_1798757493616.jpg';
import concretePourNightImg from '../assets/images/const_concrete_pour_night_1798757492693.jpg';
import {ConstructionPhotoSlide} from '../types/videotron';

export const LOCAL_CONSTRUCTION_IMAGES: string[] = [
  towerCraneDuskImg,
  highwayBridgeImg,
  steelStructureImg,
  glassSkyscraperImg,
  heavyExcavatorImg,
  concretePourNightImg,
];

const UNSPLASH_CATALOG: Array<{id: string; title: string; category: string}> = [
  {id: 'photo-1541888946425-d81bb19240f5', title: 'Konstruksi Gedung Bertingkat', category: 'Struktur Tinggi'},
  {id: 'photo-1504307651254-35680f356dfd', title: 'Pekerjaan Baja & Crane', category: 'Ereksi Baja'},
  {id: 'photo-1503387762-592deb58ef4e', title: 'Perencanaan Arsitektur Sipil', category: 'Rekayasa'},
  {id: 'photo-1590496793929-36417d3117de', title: 'Alat Berat & Fondasi', category: 'Pekerjaan Tanah'},
  {id: 'photo-1581094794329-c8112a89af12', title: 'Inspeksi Teknis Lapangan', category: 'Pengawasan'},
  {id: 'photo-1517581177682-a085bb7ffb15', title: 'Tower Crane Senja Kota', category: 'Struktur Tinggi'},
  {id: 'photo-1535732759880-bbd5c7265e3f', title: 'Pengembangan Kawasan Baru', category: 'Infrastruktur'},
  {id: 'photo-1574359411659-15573a27fd0c', title: 'Struktur Beton Bertulang', category: 'Beton & Bekisting'},
  {id: 'photo-1508450859948-4e04fabaa4ea', title: 'Pencakar Langit Modern', category: 'Fasad Gedung'},
  {id: 'photo-1565008447742-97f6f38c985c', title: 'Proyek Jalur Layang', category: 'Jalan & Jembatan'},
  {id: 'photo-1589939705384-5185137a7f0f', title: 'Konstruksi Industrial', category: 'Manufaktur Sipil'},
  {id: 'photo-1621905252507-b35492cc74b4', title: 'Koordinasi Tim K3 Proyek', category: 'Keselamatan Kerja'},
  {id: 'photo-1513467535987-fd81bc7d62f8', title: 'Pengelasan Rangka Atap', category: 'Konstruksi Baja'},
  {id: 'photo-1599707367072-cd6ada2bc375', title: 'Perancah & Bekisting Tinggi', category: 'Struktur Utama'},
  {id: 'photo-1584467735815-f778f274e296', title: 'Pengawasan Beton Cor', category: 'Kualitas Mutu'},
  {id: 'photo-1486406146926-c627a92ad1ab', title: 'Arsitektur Kaca Komersial', category: 'Finishing Fasad'},
  {id: 'photo-1523413651479-597eb2da0ad6', title: 'Material & Finishing Interior', category: 'Interior Gedung'},
  {id: 'photo-1545324418-cc1a3fa10c00', title: 'Kompleks Hunian Vertikal', category: 'Gedung Hunian'},
  {id: 'photo-1479839672679-a46483c0e7c8', title: 'Siluet Gedung Perkotaan', category: 'Perkotaan'},
  {id: 'photo-1449824913935-59a10b8d2000', title: 'Koridor Jalan Metropolitan', category: 'Tata Kota'},
  {id: 'photo-1519501025264-65ba15a82390', title: 'Lanskap Infrastruktur Malam', category: 'Infrastruktur'},
  {id: 'photo-1494526585095-c41746248156', title: 'Kawasan Properti Modern', category: 'Pengembangan'},
  {id: 'photo-1504917595217-d4dc5ebe6122', title: 'Pabrikasi Baja Berat', category: 'Workshop Baja'},
  {id: 'photo-1531834685032-c34bf0d84c77', title: 'Jaringan Tower Crane', category: 'Operasional Alat'},
  {id: 'photo-1512917774080-9991f1c4c750', title: 'Desain Fasad Minimalis', category: 'Arsitektur'},
  {id: 'photo-1504328345606-18bbc8c9d7d1', title: 'Pekerjaan Mekanikal & Las', category: 'MEP Proyek'},
  {id: 'photo-1572981779307-38b8cabb2407', title: 'Perkakas Teknik Sipil', category: 'Operasional'},
  {id: 'photo-1562259949-e8e7689d7828', title: 'Pengecatan & Finishing', category: 'Finishing'},
  {id: 'photo-1581092160607-ee22621dd758', title: 'Kalibrasi & Rekayasa', category: 'Engineering'},
  {id: 'photo-1581092918056-0c4c3acd3789', title: 'Riset Struktur Material', category: 'Laboratorium'},
  {id: 'photo-1581094288338-2314dddb7ece', title: 'Manajemen Lapangan', category: 'Pengawasan'},
  {id: 'photo-1530124566582-a618bc2615dc', title: 'Peralatan Fabrikasi Proyek', category: 'Konstruksi'},
  {id: 'photo-1487958449943-2429e8be8625', title: 'Geometri Beton Modern', category: 'Arsitektur'},
  {id: 'photo-1485083269755-a7b559a4fe5e', title: 'Pilar Jembatan & Viaduct', category: 'Jalan & Jembatan'},
  {id: 'photo-1460317442991-0ec209397118', title: 'Pembangunan Blok Kota', category: 'Gedung'},
  {id: 'photo-1477959858617-67f85cf4f1df', title: 'Kawasan Bisnis Terpadu', category: 'Perkotaan'},
  {id: 'photo-1518005020951-eccb494ad742', title: 'Struktur Monolitik Beton', category: 'Beton Pracetak'},
  {id: 'photo-1497366216548-37526070297c', title: 'Ruang Komersial Selesai', category: 'Interior'},
  {id: 'photo-1497366811353-6870744d04b2', title: 'Kantor Proyek & Studio', category: 'Manajemen'},
  {id: 'photo-1503594384566-461fe158e797', title: 'Ekskavasi Lahan Luas', category: 'Pekerjaan Tanah'},
  {id: 'photo-1533090161767-e6ffed986c88', title: 'Detail Permukaan Arsitektur', category: 'Material'},
  {id: 'photo-1429497419816-9ca5cfb4571a', title: 'Rangka Baja Atap Gedung', category: 'Konstruksi Baja'},
  {id: 'photo-1509391366360-2e959784a276', title: 'Energi Surya Atap Pabrik', category: 'Infrastruktur Hijau'},
  {id: 'photo-1473341304170-971dccb5ac1e', title: 'Jaringan Transmisi & Daya', category: 'Utilitas'},
  {id: 'photo-1444419988131-046ed4e5ffd6', title: 'Koridor Tol & Penerangan', category: 'Jalan Tol'},
  {id: 'photo-1505843513577-22bb7d21e455', title: 'Hunian Arsitektur Kontemporer', category: 'Perumahan'},
  {id: 'photo-1496564203457-11bb12075d90', title: 'Cakrawala Kota Industri', category: 'Perkotaan'},
  {id: 'photo-1515263487990-61b07816b324', title: 'Menara Apartemen Baru', category: 'Gedung Tinggi'},
  {id: 'photo-1464938050520-ef2270bb8ce8', title: 'Pola Kisi Baja Gedung', category: 'Struktur Fasad'},
  {id: 'photo-1486718448742-163732cd1544', title: 'Detail Struktur Lengkung', category: 'Arsitektur Sipil'},
];

export const CONSTRUCTION_SLIDES_50: ConstructionPhotoSlide[] = UNSPLASH_CATALOG.map(
  (item, idx) => ({
    index: idx + 1,
    title: item.title,
    category: item.category,
    unsplashUrl: `https://images.unsplash.com/${item.id}?auto=format&fit=crop&w=1920&q=80`,
    fallbackLocalUrl: LOCAL_CONSTRUCTION_IMAGES[idx % LOCAL_CONSTRUCTION_IMAGES.length],
  }),
);

export function getThumbUnsplashUrl(zeroBasedIndex: number): string {
  const safe =
    ((zeroBasedIndex % UNSPLASH_CATALOG.length) + UNSPLASH_CATALOG.length) %
    UNSPLASH_CATALOG.length;
  return `https://images.unsplash.com/${UNSPLASH_CATALOG[safe].id}?auto=format&fit=crop&w=800&q=80`;
}
