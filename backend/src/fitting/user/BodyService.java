package fitting.user;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import fitting.common.ApiException.InvalidStateException;
import fitting.common.ApiException.NotFoundException;
import fitting.common.ApiException.ValidationException;
import fitting.user.FigureDtos.FigureRequest;
import fitting.user.FigureDtos.FigureResponse;

/** The logged-in user's own named bodies. Someone else's looks like it does not exist (404). */
@Service
@Transactional
public class BodyService {

	static final int MAX_FIGURES = 5;
	static final int MAX_NAME = 20;

	private final BodyFigureRepository figures;

	public BodyService(BodyFigureRepository figures) {
		this.figures = figures;
	}

	@Transactional(readOnly = true)
	public List<FigureResponse> list(User actor) {
		return figures.findByUserIdOrderById(actor.getId()).stream().map(FigureResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public FigureResponse get(User actor, Long id) {
		return FigureResponse.from(own(actor, id));
	}

	public FigureResponse create(User actor, FigureRequest request) {
		String name = checkedName(request);
		BodyDto values = checkedValues(request);
		if (figures.countByUserId(actor.getId()) >= MAX_FIGURES) {
			throw new InvalidStateException("체형은 " + MAX_FIGURES + "개까지 저장할 수 있습니다.");
		}
		return FigureResponse.from(figures.save(new BodyFigure(actor.getId(), name, values)));
	}

	public FigureResponse update(User actor, Long id, FigureRequest request) {
		BodyFigure figure = own(actor, id);
		String name = checkedName(request);
		BodyDto values = checkedValues(request);
		figure.rename(name);
		figure.replace(values);
		return FigureResponse.from(figure);
	}

	public void delete(User actor, Long id) {
		figures.delete(own(actor, id));
	}

	private BodyFigure own(User actor, Long id) {
		return figures.findByIdAndUserId(id, actor.getId())
				.orElseThrow(() -> new NotFoundException("체형을 찾을 수 없습니다."));
	}

	private static String checkedName(FigureRequest request) {
		String name = request.name() == null ? "" : request.name().strip();
		if (name.isEmpty() || name.length() > MAX_NAME) {
			throw new ValidationException("체형 이름은 1~" + MAX_NAME + "자로 입력하세요.");
		}
		return name;
	}

	private static BodyDto checkedValues(FigureRequest request) {
		BodyDto values = request.body() == null ? BodyDto.EMPTY : request.body();
		check("키", values.height(), 100, 220, "cm");
		check("몸무게", values.weight(), 20, 200, "kg");
		check("어깨너비", values.shoulder(), 25, 70, "cm");
		check("허리둘레", values.waist(), 40, 150, "cm");
		check("엉덩이둘레", values.hip(), 50, 160, "cm");
		check("다리길이", values.leg(), 50, 120, "cm");
		check("가슴둘레", values.chest(), 60, 160, "cm");
		check("팔길이", values.arm(), 40, 90, "cm");
		check("허벅지둘레", values.thigh(), 30, 90, "cm");
		check("상체길이", values.torso(), 30, 60, "cm");
		return values;
	}

	// Written as "not in range" so that NaN (every comparison false) is rejected too.
	private static void check(String name, Double value, int min, int max, String unit) {
		if (value != null && !(value >= min && value <= max)) {
			throw new ValidationException(name + " 값은 " + min + "~" + max + unit + " 사이여야 합니다.");
		}
	}
}
