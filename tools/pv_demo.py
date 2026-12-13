"""Build the local 2x speech comparison. Requires FFmpeg, NumPy, SciPy, and Pillow.

Run from any directory: python path/to/tools/pv_demo.py --help
"""

import argparse
import json
from pathlib import Path
import subprocess
import wave

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from PIL import Image, ImageDraw, ImageFont
from scipy import fft, signal


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / "tasks/inspection-paradox/audio/vo/hook-1.mp3"
DEFAULT_OUTPUT = ROOT / "out/_staging/pv-demo"
RATE = 44100
FFT_SIZE = 2048
ANALYSIS_HOP = 512
SYNTHESIS_HOP = ANALYSIS_HOP // 2
WINDOW = np.sqrt(signal.windows.hann(FFT_SIZE, sym=False))
F0_TOLERANCE_PCT = 5
SILENCE_DBFS = -40


def decode(source, ffmpeg):
    command = [ffmpeg, "-nostdin", "-v", "error", "-i", str(source), "-map", "0:a:0",
               "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", "-f", "s16le", "pipe:1"]
    return np.frombuffer(subprocess.check_output(command), dtype="<i2")


def write_wav(path, pcm):
    with wave.open(str(path), "wb") as output:
        output.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        output.writeframes(pcm.astype("<i2", copy=False).tobytes())


def analyze(samples, window, hop):
    half = len(window) // 2
    # Center the first frame at sample zero and include the right-hand overlap tail.
    padded = np.pad(samples, (half, len(window)))
    frames = sliding_window_view(padded, len(window))[::hop]
    return fft.rfft(frames * window, axis=1)


def synthesize(spectra, length):
    frames = fft.irfft(spectra, n=FFT_SIZE, axis=1)
    size = (len(frames) - 1) * SYNTHESIS_HOP + FFT_SIZE
    output = np.zeros(size)
    weights = np.zeros(size)
    window_product = WINDOW ** 2
    for index, frame in enumerate(frames):
        start = index * SYNTHESIS_HOP
        span = slice(start, start + FFT_SIZE)
        output[span] += frame * WINDOW
        weights[span] += window_product
    span = slice(FFT_SIZE // 2, FFT_SIZE // 2 + length)
    return output[span] / weights[span]


def phase_vocoder(phases):
    expected = 2 * np.pi * ANALYSIS_HOP * np.arange(phases.shape[1]) / FFT_SIZE
    phase_difference = np.diff(phases, axis=0)
    residual = (phase_difference - expected + np.pi) % (2 * np.pi) - np.pi
    # Instantaneous angular frequency in radians/sample, advanced by the output hop.
    advances = (expected + residual) * SYNTHESIS_HOP / ANALYSIS_HOP
    accumulated = phases[0] + np.vstack((np.zeros(phases.shape[1]), np.cumsum(advances, axis=0)))
    return accumulated, phase_difference, expected, residual


def measure(pcm):
    samples = pcm.astype(np.float64) / 32768
    yin_size = round(0.050 * RATE)
    yin_hop = round(0.010 * RATE)
    min_lag = int(np.ceil(RATE / 700))
    max_lag = RATE // 70 + 1  # Extra point for interpolation.
    lags = np.arange(max_lag + 1)
    pitch = []
    centroids = []
    gate = 10 ** (SILENCE_DBFS / 20)
    window = signal.windows.hann(yin_size, sym=False)
    frequencies = fft.rfftfreq(yin_size, 1 / RATE)
    frames = sliding_window_view(samples, yin_size)[::yin_hop] if len(samples) >= yin_size else []
    for frame in frames:
        if np.sqrt(np.mean(frame ** 2)) < gate:
            continue

        spectrum = np.abs(fft.rfft(frame * window))
        centroids.append(float(spectrum @ frequencies / spectrum.sum()))

        # YIN squared difference with the same number of pairs at every lag.
        reference = frame[:-max_lag]
        energy = np.r_[0.0, np.cumsum(frame ** 2)]
        correlation = signal.correlate(frame, reference, mode="valid", method="fft")
        difference = np.maximum(0, energy[len(reference)] + energy[lags + len(reference)]
                                - energy[lags] - 2 * correlation)
        cumulative = np.cumsum(difference[1:])
        normalized = np.ones_like(difference)
        np.divide(lags[1:] * difference[1:], cumulative, out=normalized[1:], where=cumulative > 0)
        minima = np.flatnonzero((normalized[1:-1] < normalized[:-2])
                                & (normalized[1:-1] <= normalized[2:])
                                & (normalized[1:-1] < 0.20)) + 1
        minima = minima[minima >= min_lag]
        if minima.size:
            lag = minima[0]
            left, middle, right = normalized[lag - 1:lag + 2]
            offset = 0.5 * (left - right) / (left - 2 * middle + right)
            pitch.append(RATE / (lag + offset))

    return {
        "samples": len(pcm),
        "duration_s": round(len(pcm) / RATE, 9),
        "median_f0_hz": round(float(np.median(pitch)), 3) if pitch else None,
        "voiced_frames": len(pitch),
        "mean_spectral_centroid_hz": round(float(np.mean(centroids)), 3) if centroids else None,
    }


def spectrogram(path, title, pcm, time_limit):
    width, height = 840, 300
    x, y = 86, 76
    max_hz = 4000
    min_db, max_db = -80, -20
    hop = 128
    window = signal.windows.hann(FFT_SIZE, sym=False)
    magnitude = np.abs(analyze(pcm.astype(np.float64) / 32768, window, hop))
    db = 20 * np.log10(np.maximum(1e-12, 2 * magnitude / window.sum()))
    frequencies = fft.rfftfreq(FFT_SIZE, 1 / RATE)
    plot_hz = np.linspace(max_hz, 0, height)
    plot_s = np.linspace(0, time_limit, width)
    times = np.arange(len(db)) * hop / RATE
    rows = np.array([np.interp(plot_hz, frequencies, frame) for frame in db]).T
    grid = np.array([np.interp(plot_s, times, row) for row in rows])
    colors = np.array([(12, 16, 33), (45, 39, 99), (119, 57, 129),
                       (205, 94, 97), (250, 160, 91), (255, 239, 178)])
    stops = np.linspace(min_db, max_db, len(colors))
    pixels = np.stack([np.interp(grid, stops, channel) for channel in colors.T], axis=-1)
    duration = len(pcm) / RATE
    pixels[:, plot_s >= duration] = (31, 37, 54)

    ink, muted = "#ecf0f7", "#bac5d7"
    canvas = Image.new("RGB", (1048, 439), "#141a28")
    canvas.paste(Image.fromarray(pixels.astype(np.uint8)), (x, y))
    draw = ImageDraw.Draw(canvas)
    title_font = ImageFont.load_default(size=27)
    label_font = ImageFont.load_default(size=15)
    draw.text((x, 19), title, font=title_font, fill=ink)
    draw.text((x + width, 28), f"{duration:.3f} s of audio", font=label_font, fill=muted, anchor="ra")
    draw.text((x - 12, y - 26), "Hz", font=label_font, fill=muted, anchor="ra")
    for hz in range(0, max_hz + 1, 1000):
        row = y + round((1 - hz / max_hz) * (height - 1))
        draw.line((x - 7, row, x - 1, row), fill=muted)
        draw.text((x - 12, row), str(hz), font=label_font, fill=muted, anchor="rm")
    for seconds in np.arange(0, time_limit + 0.01, 0.5):
        column = x + round(seconds / time_limit * (width - 1))
        draw.line((column, y + height, column, y + height + 5), fill=muted)
        draw.text((column, y + height + 10), f"{seconds:.1f}", font=label_font, fill=muted, anchor="ma")
    draw.text((x + width // 2, 413), "Time (s)", font=label_font, fill=ink, anchor="ma")
    draw.rectangle((x - 1, y - 1, x + width, y + height), outline="#68768d")

    bar_x = x + width + 20
    draw.text((bar_x, y - 26), "dBFS", font=label_font, fill=muted)
    for row, value in enumerate(np.linspace(max_db, min_db, height)):
        color = tuple(int(np.interp(value, stops, channel)) for channel in colors.T)
        draw.line((bar_x, y + row, bar_x + 13, y + row), fill=color)
    for value in range(min_db, max_db + 1, 20):
        row = y + round((max_db - value) / (max_db - min_db) * (height - 1))
        draw.text((bar_x + 19, row), str(value), font=label_font, fill=muted, anchor="lm")
    canvas.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="dry speech file (default: inspection-paradox hook-1.mp3)")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUTPUT, help="output directory")
    parser.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg executable for PCM decoding")
    args = parser.parse_args()

    source = (args.input or DEFAULT_INPUT).resolve()
    pcm = decode(source, args.ffmpeg)
    if args.input is None and len(pcm) < 3 * RATE:
        candidates = sorted(ROOT.glob("tasks/*/audio/vo/*.mp3"))
        for candidate in candidates:
            clip = decode(candidate, args.ffmpeg)
            if len(clip) > len(pcm):
                source, pcm = candidate, clip
    if not len(pcm):
        parser.error("the input decoded to zero samples")

    # All transformations use exactly the PCM that is written to source.wav.
    filecut = pcm[::2]
    spectra = analyze(pcm.astype(np.float64) / 32768, WINDOW, ANALYSIS_HOP)
    magnitude, phases = np.abs(spectra), np.angle(spectra)
    accumulated, phase_difference, expected, residual = phase_vocoder(phases)
    naive = synthesize(magnitude * np.exp(1j * phases), len(filecut))
    vocoded = synthesize(magnitude * np.exp(1j * accumulated), len(filecut))
    # One common attenuation, only if needed to prevent clipping either reconstruction.
    peak = max(float(np.max(np.abs(naive))), float(np.max(np.abs(vocoded))))
    gain = min(1.0, (32767 / 32768) / peak) if peak else 1.0
    versions = {
        "source": pcm,
        "v1-filecut": filecut,
        "v2-naive-overlap": np.rint(naive * gain * 32768).astype("<i2"),
        "v3-phase-vocoder": np.rint(vocoded * gain * 32768).astype("<i2"),
    }
    out = args.out_dir
    out.mkdir(parents=True, exist_ok=True)
    measured = {}
    for name, samples in versions.items():
        write_wav(out / f"{name}.wav", samples)
        measured[name] = measure(samples)

    time_limit = np.ceil(2 * len(pcm) / RATE) / 2
    for name, suffix, title in (
        ("source", "source", "Source / original dry speech"),
        ("v1-filecut", "v1", "V1 / 2x sample skipping"),
        ("v3-phase-vocoder", "v3", "V3 / 2x phase vocoder"),
    ):
        spectrogram(out / f"spectrogram-{suffix}.png", title, versions[name], time_limit)

    f0_source = measured["source"]["median_f0_hz"]
    f0_v1 = measured["v1-filecut"]["median_f0_hz"]
    f0_v3 = measured["v3-phase-vocoder"]["median_f0_hz"]
    v1_error = round(100 * (f0_v1 / (2 * f0_source) - 1), 3) if f0_source and f0_v1 else None
    v3_error = round(100 * (f0_v3 / f0_source - 1), 3) if f0_source and f0_v3 else None
    v1_pass = v1_error is not None and abs(v1_error) <= F0_TOLERANCE_PCT
    v3_pass = v3_error is not None and abs(v3_error) <= F0_TOLERANCE_PCT
    metrics = {
        "source_file": (source.relative_to(ROOT) if source.is_relative_to(ROOT) else source).as_posix(),
        "wav_format": {"sample_rate_hz": RATE, "channels": 1, "bits_per_sample": 16},
        "duration_method": "PCM sample count / sample rate; 2x versions have ceil(source samples / 2) samples",
        "f0_method": "YIN on 50 ms frames, 10 ms hop, 70-700 Hz lag range, RMS gate -40 dBFS, "
                     "first CMND minimum below 0.20 with parabolic interpolation; median of voiced frames",
        "spectral_centroid_method": "Mean of magnitude-weighted rFFT bin frequencies on periodic Hann "
                                    "50 ms frames, 10 ms hop, RMS gate -40 dBFS",
        "stft": {"fft_size": FFT_SIZE, "analysis_hop": ANALYSIS_HOP, "synthesis_hop": SYNTHESIS_HOP,
                 "window": "periodic sqrt(Hann) with weighted overlap-add"},
        "v2_v3_common_gain": gain,
        "versions": measured,
        "f0_tolerance_pct": F0_TOLERANCE_PCT,
        "v1_f0_error_vs_twice_source_pct": v1_error,
        "v3_f0_error_vs_source_pct": v3_error,
        "v1_f0_pass": v1_pass,
        "v3_f0_pass": v3_pass,
    }
    report = json.dumps(metrics, indent=2)
    (out / "metrics.json").write_text(report + "\n", encoding="utf-8")
    print(report)
    if not v3_pass:
        debug_path = out / "phase-debug.npz"
        np.savez(debug_path, input_phases_rad=phases, phase_difference_rad=phase_difference,
                 expected_increment_rad=expected, wrapped_residual_rad=residual,
                 accumulated_phase_rad=accumulated, sample_rate=RATE, fft_size=FFT_SIZE,
                 analysis_hop=ANALYSIS_HOP, synthesis_hop=SYNTHESIS_HOP)
        print(f"V3 failed the F0 gate. Phase intermediates saved to {debug_path}.")
    return 0 if v1_pass and v3_pass else 1


if __name__ == "__main__":
    raise SystemExit(main())
