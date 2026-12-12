package buddy;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.ai.ollama.OllamaChatModel;
import tools.jackson.databind.ObjectMapper;

class CompanionTest {

  @Test
  void rejectsInventedFiguresAndScopesCache() {
    var model = mock(OllamaChatModel.class);
    when(model.call(anyString())).thenReturn(
      "{\"tip\":\"plan\",\"total\":888}",
      "{\"tip\":\"review\"}",
      "not JSON"
    );
    var service = new Companion(null, null, model, new ObjectMapper());
    assertNull(service.select(1, "summary"));
    assertEquals("review", service.select(1, "summary"));
    assertEquals("review", service.select(1, "summary"));
    assertNull(service.select(2, "summary"));
    verify(model, times(3)).call(anyString());
  }
}
