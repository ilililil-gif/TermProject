package fitting.ai;

import java.awt.Image;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayDeque;

import javax.imageio.ImageIO;

import fitting.common.ApiException.UpstreamException;

/**
 * Turns the white background of a picture into transparency: every near-white pixel connected to the picture's edge
 * becomes see-through, so white parts inside the garment stay. The result is a PNG scaled down to at most MAX pixels.
 */
final class BackgroundRemover {

	static final int MAX = 800;
	/** How far from pure white (per channel) still counts as background. */
	private static final int TOLERANCE = 22;

	private BackgroundRemover() {
	}

	static byte[] cutOut(byte[] picture) {
		try {
			BufferedImage source = ImageIO.read(new ByteArrayInputStream(picture));
			if (source == null) {
				throw new UpstreamException("AI가 올바른 그림을 돌려주지 않았습니다.");
			}
			double ratio = Math.min(1.0, (double) MAX / Math.max(source.getWidth(), source.getHeight()));
			int w = Math.max(1, (int) Math.round(source.getWidth() * ratio));
			int h = Math.max(1, (int) Math.round(source.getHeight() * ratio));
			BufferedImage image = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
			var g = image.createGraphics();
			try {
				g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
				g.drawImage(source.getScaledInstance(w, h, Image.SCALE_SMOOTH), 0, 0, null);
			} finally {
				g.dispose();
			}
			clearBackground(image);
			try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
				ImageIO.write(image, "png", out);
				return out.toByteArray();
			}
		} catch (IOException e) {
			throw new UpstreamException("AI가 올바른 그림을 돌려주지 않았습니다.");
		}
	}

	private static boolean nearWhite(int argb) {
		return ((argb >> 16) & 255) >= 255 - TOLERANCE && ((argb >> 8) & 255) >= 255 - TOLERANCE
				&& (argb & 255) >= 255 - TOLERANCE;
	}

	static void clearBackground(BufferedImage image) {
		int w = image.getWidth(), h = image.getHeight();
		boolean[] background = new boolean[w * h];
		ArrayDeque<int[]> queue = new ArrayDeque<>();
		for (int x = 0; x < w; x++) {
			queue.add(new int[] { x, 0 });
			queue.add(new int[] { x, h - 1 });
		}
		for (int y = 0; y < h; y++) {
			queue.add(new int[] { 0, y });
			queue.add(new int[] { w - 1, y });
		}
		while (!queue.isEmpty()) {
			int[] p = queue.poll();
			int x = p[0], y = p[1];
			if (x < 0 || y < 0 || x >= w || y >= h || background[y * w + x] || !nearWhite(image.getRGB(x, y))) {
				continue;
			}
			background[y * w + x] = true;
			queue.add(new int[] { x + 1, y });
			queue.add(new int[] { x - 1, y });
			queue.add(new int[] { x, y + 1 });
			queue.add(new int[] { x, y - 1 });
		}
		for (int y = 0; y < h; y++) {
			for (int x = 0; x < w; x++) {
				if (background[y * w + x]) {
					image.setRGB(x, y, 0);
				} else if (touchesBackground(background, w, h, x, y)) {
					// the rim: half see-through, so the cut edge is not jagged
					int argb = image.getRGB(x, y);
					image.setRGB(x, y, (argb & 0x00FFFFFF) | (0x99 << 24));
				}
			}
		}
	}

	private static boolean touchesBackground(boolean[] background, int w, int h, int x, int y) {
		return (x > 0 && background[y * w + x - 1]) || (x < w - 1 && background[y * w + x + 1])
				|| (y > 0 && background[(y - 1) * w + x]) || (y < h - 1 && background[(y + 1) * w + x]);
	}
}
