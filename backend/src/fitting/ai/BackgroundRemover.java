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
 * becomes see-through, so white parts inside the garment stay. The see-through margin is then cut off, so the garment
 * fills the picture and looks as big as the others when shown in a same-sized slot. The result is a PNG scaled down to at
 * most MAX pixels.
 */
final class BackgroundRemover {

	static final int MAX = 800;
	/** How far from pure white (per channel) still counts as background. */
	private static final int TOLERANCE = 22;
	/** Transparent pixels left around the garment after trimming. */
	private static final int MARGIN = 6;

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
				ImageIO.write(trim(image), "png", out);
				return out.toByteArray();
			}
		} catch (IOException e) {
			throw new UpstreamException("AI가 올바른 그림을 돌려주지 않았습니다.");
		}
	}

	/**
	 * The picture cut down to the box holding the garment (plus MARGIN). A small leftover speck far from the garment must
	 * not keep the margin, so only the visible areas that are not tiny next to the biggest one count (a pair of shoes
	 * is two areas of similar size and stays whole). Unchanged if nothing is visible.
	 */
	static BufferedImage trim(BufferedImage image) {
		int w = image.getWidth(), h = image.getHeight();
		boolean[] seen = new boolean[w * h];
		int[] stack = new int[w * h];
		java.util.List<int[]> areas = new java.util.ArrayList<>(); // {pixels, left, top, right, bottom}
		for (int start = 0; start < w * h; start++) {
			if (seen[start] || (image.getRGB(start % w, start / w) >>> 24) == 0) {
				continue;
			}
			int[] area = { 0, w, h, -1, -1 };
			int top = 0;
			stack[top++] = start;
			seen[start] = true;
			while (top > 0) {
				int p = stack[--top];
				int x = p % w, y = p / w;
				area[0]++;
				area[1] = Math.min(area[1], x);
				area[2] = Math.min(area[2], y);
				area[3] = Math.max(area[3], x);
				area[4] = Math.max(area[4], y);
				for (int dy = -1; dy <= 1; dy++) {
					for (int dx = -1; dx <= 1; dx++) {
						int nx = x + dx, ny = y + dy;
						if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx]
								|| (image.getRGB(nx, ny) >>> 24) == 0) {
							continue;
						}
						seen[ny * w + nx] = true;
						stack[top++] = ny * w + nx;
					}
				}
			}
			areas.add(area);
		}
		int biggest = areas.stream().mapToInt(a -> a[0]).max().orElse(0);
		if (biggest == 0) {
			return image;
		}
		int left = w, top = h, right = -1, bottom = -1;
		for (int[] a : areas) {
			if (a[0] * 50 >= biggest) {
				left = Math.min(left, a[1]);
				top = Math.min(top, a[2]);
				right = Math.max(right, a[3]);
				bottom = Math.max(bottom, a[4]);
			}
		}
		left = Math.max(0, left - MARGIN);
		top = Math.max(0, top - MARGIN);
		right = Math.min(w - 1, right + MARGIN);
		bottom = Math.min(h - 1, bottom + MARGIN);
		return image.getSubimage(left, top, right - left + 1, bottom - top + 1);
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
