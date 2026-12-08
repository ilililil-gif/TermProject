package fitting.user;

/** What the body endpoints receive and send back. */
public final class FigureDtos {

	private FigureDtos() {
	}

	public record FigureRequest(String name, BodyDto body) {
	}

	public record FigureResponse(Long id, String name, BodyDto body) {

		static FigureResponse from(BodyFigure figure) {
			return new FigureResponse(figure.getId(), figure.getName(), figure.toDto());
		}
	}
}
