package fitting.user;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Moves measurements saved while a user could keep only one body into a figure named "나". Safe to run repeatedly. */
@Component
public class BodyMigration implements ApplicationRunner {

	private final BodyProfileRepository old;
	private final BodyFigureRepository figures;

	public BodyMigration(BodyProfileRepository old, BodyFigureRepository figures) {
		this.old = old;
		this.figures = figures;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		for (BodyProfile profile : old.findAll()) {
			if (!profile.toDto().isEmpty()) {
				figures.save(new BodyFigure(profile.getUserId(), "나", profile.toDto()));
			}
			old.delete(profile);
		}
	}
}
