import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';

export const useWebRTC = () => {
  const { wsRef, peerID, setRtcSignalCallback } = useApp();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isInCall, setIsInCall] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const iceServers = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  const sendSignal = (data: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'rtc_signal',
          payload: data,
        })
      );
    }
  };

  const setupPeerConnection = () => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(iceServers);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'candidate', candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      }
    };

    // Add local tracks if available
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    return pc;
  };

  const startCall = async () => {
    try {
      setCallError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      setLocalStream(stream);
      localStreamRef.current = stream;
      setIsInCall(true);

      const pc = setupPeerConnection();

      // Create Offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({ type: 'offer', sdp: offer });
    } catch (err: any) {
      console.error('Failed to get media devices:', err);
      setCallError('Could not access camera/microphone. Audio/Video calls require permissions.');
    }
  };

  const endCall = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (pcRef.current) {
      pcRef.current.close();
    }
    pcRef.current = null;
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setIsInCall(false);
    setIsMuted(false);
    setIsCameraOff(false);
    sendSignal({ type: 'end_call' });
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  };

  // Listen to WebRTC signaling from the app context
  useEffect(() => {
    const handleSignal = async (signal: any) => {
      try {
        switch (signal.type) {
          case 'offer': {
            // Received call, request local media if not already running
            let stream = localStreamRef.current;
            if (!stream) {
              try {
                stream = await navigator.mediaDevices.getUserMedia({
                  video: true,
                  audio: true,
                });
                setLocalStream(stream);
                localStreamRef.current = stream;
                setIsInCall(true);
              } catch (err) {
                console.error('Failed to get media devices on offer:', err);
                setCallError('Stranger tried calling, but camera/microphone permission was denied.');
                return;
              }
            }

            const pc = setupPeerConnection();
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal({ type: 'answer', sdp: answer });
            break;
          }

          case 'answer':
            if (pcRef.current) {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            }
            break;

          case 'candidate':
            if (pcRef.current && signal.candidate) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(signal.candidate));
            }
            break;

          case 'end_call':
            // Clean up connection locally
            if (localStreamRef.current) {
              localStreamRef.current.getTracks().forEach((track) => track.stop());
            }
            if (pcRef.current) {
              pcRef.current.close();
            }
            pcRef.current = null;
            localStreamRef.current = null;
            setLocalStream(null);
            setRemoteStream(null);
            setIsInCall(false);
            setIsMuted(false);
            setIsCameraOff(false);
            break;
        }
      } catch (err) {
        console.error('Error handling WebRTC signal:', err);
      }
    };

    setRtcSignalCallback(() => handleSignal);

    return () => {
      setRtcSignalCallback(null);
    };
  }, [peerID, localStream]);

  // Clean up on component unmount
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (pcRef.current) {
        pcRef.current.close();
      }
    };
  }, []);

  return {
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isInCall,
    callError,
    startCall,
    endCall,
    toggleMute,
    toggleCamera,
  };
};
