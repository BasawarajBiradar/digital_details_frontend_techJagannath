import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { environment } from '@env/environment';
import { BusLiveStreamService } from './bus-live-stream.service';

describe('BusLiveStreamService', () => {
  let service: BusLiveStreamService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'parent-jwt-token');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BusLiveStreamService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.stopWatching();
    vi.restoreAllMocks();
    httpMock.verify();
    localStorage.clear();
  });

  it('uses Authorization header for SSE fetch without token query param and parses SSE events', async () => {
    const encoder = new TextEncoder();
    const ssePayload = 'event:location\ndata:{"busId":5,"busNumber":"MH-12-AB-1001","isSharing":true,"latitude":18.52,"longitude":73.85}\n\n';
    let readIndex = 0;

    const fakeStream = new ReadableStream({
      pull(controller) {
        if (readIndex === 0) {
          readIndex++;
          controller.enqueue(encoder.encode(ssePayload));
        } else {
          // Keep stream open until aborted
        }
      },
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(fakeStream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    );

    service.startWatching(5);
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(`${environment.apiUrl}/api/student/buses/5/stream`);
    expect(String(calledUrl)).not.toContain('token=');
    expect((init?.headers as Record<string, string>)['Authorization']).toBe('Bearer parent-jwt-token');
    expect(service.connectionState()).toBe('live-sse');
    expect(service.latestLocation()?.latitude).toBe(18.52);
  });

  it('falls back to 5-second polling when SSE connection fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

    service.startWatching(7);
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(service.connectionState()).toBe('polling-fallback');
    const pollReq = httpMock.expectOne(`${environment.apiUrl}/api/student/buses/7/location`);
    expect(pollReq.request.method).toBe('GET');
    pollReq.flush({
      success: true,
      data: {
        busId: 7,
        busNumber: 'MH-12-CD-2002',
        isSharing: true,
        latitude: 18.53,
        longitude: 73.86,
      },
    });

    expect(service.latestLocation()?.busId).toBe(7);
    expect(service.latestLocation()?.latitude).toBe(18.53);
  });
});
