"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getClientAuthSession } from "@/lib/clientSession";
import { serializedPlayerVolume } from "@/lib/serializedPlayerVolume";
import type { MockSpotifyPlayer } from "@/lib/mockSpotifyStore";
import { mockPlayback } from "@/lib/mockPlayback";

type PlaybackPlayer = Spotify.Player | MockSpotifyPlayer;

interface SpotifyPlayerContextType {
  player: PlaybackPlayer | null;
  isReady: boolean;
  deviceId: string | null;
  authenticated: boolean | null;
  sessionError?: boolean;
}

const SpotifyPlayerContext = createContext<SpotifyPlayerContextType>({
  player: null,
  isReady: false,
  deviceId: null,
  authenticated: null,
});

export const useSpotifyPlayer = () => useContext(SpotifyPlayerContext);

export function SpotifyPlayerProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<PlaybackPlayer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [sessionError, setSessionError] = useState(false);

  useEffect(() => {
    if (mockPlayback) {
      setAuthenticated(true);
      setToken(null);
      return;
    }

    let active = true;

    getClientAuthSession()
      .then((session) => {
        if (!active) return;

        setAuthenticated(session.authenticated);
        setToken(session.authenticated ? session.accessToken : null);
      })
      .catch(() => {
        if (!active) return;

        setSessionError(true);
        setAuthenticated(false);
        setToken(null);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mockPlayback) {
      setPlayer(serializedPlayerVolume(mockPlayback.mockSpotifyPlayer));
      setDeviceId("cdvicious-mock-device");
      setIsReady(true);

      return () => {
        setPlayer(null);
        setDeviceId(null);
        setIsReady(false);
      };
    }

    if (!token) {
      setPlayer(null);
      setDeviceId(null);
      setIsReady(false);
      return;
    }

    let active = true;
    let spotifyPlayer: Spotify.Player | null = null;

    const handlePlayerStateChanged = () => {
      window.dispatchEvent(new Event("cdvicious:player_state_changed"));
    };

    window.onSpotifyWebPlaybackSDKReady = () => {
      if (!active) return;

      spotifyPlayer = new window.Spotify.Player({
        name: "CDvicious Web Player",
        getOAuthToken: (cb) => {
          // The SDK requests this again at expiry; keep the existing player.
          getClientAuthSession({ refresh: true })
            .then((session) => {
              if (!active) return;

              setAuthenticated(session.authenticated);
              if (!session.authenticated || !session.accessToken) {
                return;
              }

              cb(session.accessToken);
            })
            .catch(() => {
              if (!active) return;

              setAuthenticated(false);
            });
        },
        volume: 0.5,
      });

      spotifyPlayer.addListener("ready", ({ device_id }) => {
        console.log("🎧 Dispositivo Listo con ID:", device_id);
        setDeviceId(device_id);
        setIsReady(true);
      });

      spotifyPlayer.addListener("not_ready", ({ device_id }) => {
        console.log("❌ Dispositivo desconectado:", device_id);
        setIsReady(false);
      });

      spotifyPlayer.addListener(
        "player_state_changed",
        handlePlayerStateChanged,
      );

      spotifyPlayer.addListener("initialization_error", ({ message }) =>
        console.error(message),
      );
      spotifyPlayer.addListener("authentication_error", ({ message }) =>
        console.error(message),
      );
      spotifyPlayer.addListener("account_error", ({ message }) =>
        console.error(message),
      );

      spotifyPlayer.connect();
      setPlayer(serializedPlayerVolume(spotifyPlayer));
    };

    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      active = false;

      if (spotifyPlayer) {
        spotifyPlayer.removeListener(
          "player_state_changed",
          handlePlayerStateChanged,
        );
        spotifyPlayer.disconnect();
        spotifyPlayer = null;
      }

      setPlayer(null);
      setDeviceId(null);
      setIsReady(false);

      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, [token]);

  return (
    <SpotifyPlayerContext.Provider
      value={{ player, isReady, deviceId, authenticated, sessionError }}
    >
      {children}
    </SpotifyPlayerContext.Provider>
  );
}
