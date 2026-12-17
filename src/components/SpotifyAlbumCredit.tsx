import Image from "next/image";
import { spotifyAlbumUrl } from "@/lib/spotifyArtwork";
import styles from "./SpotifyAlbumCredit.module.css";

export function SpotifyAlbumCredit({ id, cover, name, artwork = true }: { id?: string; cover?: string; name: string; artwork?: boolean }) {
  const href = spotifyAlbumUrl(id);
  if (!href) return null;
  return <a className={styles.link} href={href} target="_blank" rel="noreferrer" aria-label={`Abrir ${name} en Spotify`} data-spotify-credit>
    {artwork && cover && <Image src={cover} alt={`Portada de ${name}`} width={64} height={64} unoptimized />}
    <span>Spotify ↗</span>
  </a>;
}
